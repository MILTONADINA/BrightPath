//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_loss_dto.g.dart';

/// RecordLossDto
///
/// Properties:
/// * [copyId] - Physical copy that is lost or damaged
/// * [kind] - Finding
/// * [expectedVersion] - Copy custody version the caller last read
/// * [loanId] - Loan the copy was on, if any
/// * [note] - Short reason for the record
/// * [intentId] - Client intent ID (FR-003); a retry reuses this value
@BuiltValue()
abstract class RecordLossDto
    implements Built<RecordLossDto, RecordLossDtoBuilder> {
  /// Physical copy that is lost or damaged
  @BuiltValueField(wireName: r'copy_id')
  String get copyId;

  /// Finding
  @BuiltValueField(wireName: r'kind')
  RecordLossDtoKindEnum get kind;
  // enum kindEnum {  lost,  damaged,  };

  /// Copy custody version the caller last read
  @BuiltValueField(wireName: r'expected_version')
  num get expectedVersion;

  /// Loan the copy was on, if any
  @BuiltValueField(wireName: r'loan_id')
  String? get loanId;

  /// Short reason for the record
  @BuiltValueField(wireName: r'note')
  String? get note;

  /// Client intent ID (FR-003); a retry reuses this value
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  RecordLossDto._();

  factory RecordLossDto([void updates(RecordLossDtoBuilder b)]) =
      _$RecordLossDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecordLossDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordLossDto> get serializer =>
      _$RecordLossDtoSerializer();
}

class _$RecordLossDtoSerializer implements PrimitiveSerializer<RecordLossDto> {
  @override
  final Iterable<Type> types = const [RecordLossDto, _$RecordLossDto];

  @override
  final String wireName = r'RecordLossDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordLossDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'copy_id';
    yield serializers.serialize(
      object.copyId,
      specifiedType: const FullType(String),
    );
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(RecordLossDtoKindEnum),
    );
    yield r'expected_version';
    yield serializers.serialize(
      object.expectedVersion,
      specifiedType: const FullType(num),
    );
    if (object.loanId != null) {
      yield r'loan_id';
      yield serializers.serialize(
        object.loanId,
        specifiedType: const FullType(String),
      );
    }
    if (object.note != null) {
      yield r'note';
      yield serializers.serialize(
        object.note,
        specifiedType: const FullType(String),
      );
    }
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RecordLossDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(
      serializers,
      object,
      specifiedType: specifiedType,
    ).toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required RecordLossDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'copy_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.copyId = valueDes;
          break;
        case r'kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(RecordLossDtoKindEnum),
                  )
                  as RecordLossDtoKindEnum;
          result.kind = valueDes;
          break;
        case r'expected_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.expectedVersion = valueDes;
          break;
        case r'loan_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.loanId = valueDes;
          break;
        case r'note':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.note = valueDes;
          break;
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecordLossDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordLossDtoBuilder();
    final serializedList = (serialized as Iterable<Object?>).toList();
    final unhandled = <Object?>[];
    _deserializeProperties(
      serializers,
      serialized,
      specifiedType: specifiedType,
      serializedList: serializedList,
      unhandled: unhandled,
      result: result,
    );
    return result.build();
  }
}

class RecordLossDtoKindEnum extends EnumClass {
  /// Finding
  @BuiltValueEnumConst(wireName: r'lost')
  static const RecordLossDtoKindEnum lost = _$recordLossDtoKindEnum_lost;

  /// Finding
  @BuiltValueEnumConst(wireName: r'damaged')
  static const RecordLossDtoKindEnum damaged = _$recordLossDtoKindEnum_damaged;

  static Serializer<RecordLossDtoKindEnum> get serializer =>
      _$recordLossDtoKindEnumSerializer;

  const RecordLossDtoKindEnum._(String name) : super(name);

  static BuiltSet<RecordLossDtoKindEnum> get values =>
      _$recordLossDtoKindEnumValues;
  static RecordLossDtoKindEnum valueOf(String name) =>
      _$recordLossDtoKindEnumValueOf(name);
}

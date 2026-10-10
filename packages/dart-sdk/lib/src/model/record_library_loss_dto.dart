//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_library_loss_dto.g.dart';

/// RecordLibraryLossDto
///
/// Properties:
/// * [intentId] - Client-minted idempotency intent; a retry returns the first effect
/// * [copyId]
/// * [loanId]
/// * [kind]
/// * [notes]
@BuiltValue()
abstract class RecordLibraryLossDto
    implements Built<RecordLibraryLossDto, RecordLibraryLossDtoBuilder> {
  /// Client-minted idempotency intent; a retry returns the first effect
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'copy_id')
  String get copyId;

  @BuiltValueField(wireName: r'loan_id')
  String? get loanId;

  @BuiltValueField(wireName: r'kind')
  RecordLibraryLossDtoKindEnum get kind;
  // enum kindEnum {  LOST,  DAMAGED,  };

  @BuiltValueField(wireName: r'notes')
  String get notes;

  RecordLibraryLossDto._();

  factory RecordLibraryLossDto([void updates(RecordLibraryLossDtoBuilder b)]) =
      _$RecordLibraryLossDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecordLibraryLossDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordLibraryLossDto> get serializer =>
      _$RecordLibraryLossDtoSerializer();
}

class _$RecordLibraryLossDtoSerializer
    implements PrimitiveSerializer<RecordLibraryLossDto> {
  @override
  final Iterable<Type> types = const [
    RecordLibraryLossDto,
    _$RecordLibraryLossDto,
  ];

  @override
  final String wireName = r'RecordLibraryLossDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordLibraryLossDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'copy_id';
    yield serializers.serialize(
      object.copyId,
      specifiedType: const FullType(String),
    );
    if (object.loanId != null) {
      yield r'loan_id';
      yield serializers.serialize(
        object.loanId,
        specifiedType: const FullType(String),
      );
    }
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(RecordLibraryLossDtoKindEnum),
    );
    yield r'notes';
    yield serializers.serialize(
      object.notes,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RecordLibraryLossDto object, {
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
    required RecordLibraryLossDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'copy_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.copyId = valueDes;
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
        case r'kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(RecordLibraryLossDtoKindEnum),
                  )
                  as RecordLibraryLossDtoKindEnum;
          result.kind = valueDes;
          break;
        case r'notes':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.notes = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecordLibraryLossDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordLibraryLossDtoBuilder();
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

class RecordLibraryLossDtoKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LOST')
  static const RecordLibraryLossDtoKindEnum LOST =
      _$recordLibraryLossDtoKindEnum_LOST;
  @BuiltValueEnumConst(wireName: r'DAMAGED')
  static const RecordLibraryLossDtoKindEnum DAMAGED =
      _$recordLibraryLossDtoKindEnum_DAMAGED;

  static Serializer<RecordLibraryLossDtoKindEnum> get serializer =>
      _$recordLibraryLossDtoKindEnumSerializer;

  const RecordLibraryLossDtoKindEnum._(String name) : super(name);

  static BuiltSet<RecordLibraryLossDtoKindEnum> get values =>
      _$recordLibraryLossDtoKindEnumValues;
  static RecordLibraryLossDtoKindEnum valueOf(String name) =>
      _$recordLibraryLossDtoKindEnumValueOf(name);
}

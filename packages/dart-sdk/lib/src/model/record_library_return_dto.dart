//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_library_return_dto.g.dart';

/// RecordLibraryReturnDto
///
/// Properties:
/// * [intentId] - Client-minted idempotency intent; a retry returns the first effect
/// * [condition]
/// * [conditionDisputed] - Disputed condition is recorded as a separate fact
/// * [conditionNote]
@BuiltValue()
abstract class RecordLibraryReturnDto
    implements Built<RecordLibraryReturnDto, RecordLibraryReturnDtoBuilder> {
  /// Client-minted idempotency intent; a retry returns the first effect
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'condition')
  RecordLibraryReturnDtoConditionEnum? get condition;
  // enum conditionEnum {  new,  good,  fair,  poor,  damaged,  };

  /// Disputed condition is recorded as a separate fact
  @BuiltValueField(wireName: r'condition_disputed')
  bool? get conditionDisputed;

  @BuiltValueField(wireName: r'condition_note')
  String? get conditionNote;

  RecordLibraryReturnDto._();

  factory RecordLibraryReturnDto([
    void updates(RecordLibraryReturnDtoBuilder b),
  ]) = _$RecordLibraryReturnDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecordLibraryReturnDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordLibraryReturnDto> get serializer =>
      _$RecordLibraryReturnDtoSerializer();
}

class _$RecordLibraryReturnDtoSerializer
    implements PrimitiveSerializer<RecordLibraryReturnDto> {
  @override
  final Iterable<Type> types = const [
    RecordLibraryReturnDto,
    _$RecordLibraryReturnDto,
  ];

  @override
  final String wireName = r'RecordLibraryReturnDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordLibraryReturnDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    if (object.condition != null) {
      yield r'condition';
      yield serializers.serialize(
        object.condition,
        specifiedType: const FullType(RecordLibraryReturnDtoConditionEnum),
      );
    }
    if (object.conditionDisputed != null) {
      yield r'condition_disputed';
      yield serializers.serialize(
        object.conditionDisputed,
        specifiedType: const FullType(bool),
      );
    }
    if (object.conditionNote != null) {
      yield r'condition_note';
      yield serializers.serialize(
        object.conditionNote,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    RecordLibraryReturnDto object, {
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
    required RecordLibraryReturnDtoBuilder result,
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
        case r'condition':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      RecordLibraryReturnDtoConditionEnum,
                    ),
                  )
                  as RecordLibraryReturnDtoConditionEnum;
          result.condition = valueDes;
          break;
        case r'condition_disputed':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.conditionDisputed = valueDes;
          break;
        case r'condition_note':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.conditionNote = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecordLibraryReturnDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordLibraryReturnDtoBuilder();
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

class RecordLibraryReturnDtoConditionEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'new')
  static const RecordLibraryReturnDtoConditionEnum new_ =
      _$recordLibraryReturnDtoConditionEnum_new_;
  @BuiltValueEnumConst(wireName: r'good')
  static const RecordLibraryReturnDtoConditionEnum good =
      _$recordLibraryReturnDtoConditionEnum_good;
  @BuiltValueEnumConst(wireName: r'fair')
  static const RecordLibraryReturnDtoConditionEnum fair =
      _$recordLibraryReturnDtoConditionEnum_fair;
  @BuiltValueEnumConst(wireName: r'poor')
  static const RecordLibraryReturnDtoConditionEnum poor =
      _$recordLibraryReturnDtoConditionEnum_poor;
  @BuiltValueEnumConst(wireName: r'damaged')
  static const RecordLibraryReturnDtoConditionEnum damaged =
      _$recordLibraryReturnDtoConditionEnum_damaged;

  static Serializer<RecordLibraryReturnDtoConditionEnum> get serializer =>
      _$recordLibraryReturnDtoConditionEnumSerializer;

  const RecordLibraryReturnDtoConditionEnum._(String name) : super(name);

  static BuiltSet<RecordLibraryReturnDtoConditionEnum> get values =>
      _$recordLibraryReturnDtoConditionEnumValues;
  static RecordLibraryReturnDtoConditionEnum valueOf(String name) =>
      _$recordLibraryReturnDtoConditionEnumValueOf(name);
}

//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_disclosure_grant_dto.g.dart';

/// RecordDisclosureGrantDto
///
/// Properties:
/// * [intentId] - Client idempotency key. A retry with the same key returns the same grant row.
/// * [purposeCode] - Approved purpose code (for example transfer)
/// * [recipientId] - Opaque identifier of the recipient
/// * [status] - withdrawn refuses new disclosure for this exact pair; prior rows are kept
@BuiltValue()
abstract class RecordDisclosureGrantDto
    implements
        Built<RecordDisclosureGrantDto, RecordDisclosureGrantDtoBuilder> {
  /// Client idempotency key. A retry with the same key returns the same grant row.
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Approved purpose code (for example transfer)
  @BuiltValueField(wireName: r'purpose_code')
  String get purposeCode;

  /// Opaque identifier of the recipient
  @BuiltValueField(wireName: r'recipient_id')
  String get recipientId;

  /// withdrawn refuses new disclosure for this exact pair; prior rows are kept
  @BuiltValueField(wireName: r'status')
  RecordDisclosureGrantDtoStatusEnum get status;
  // enum statusEnum {  granted,  withdrawn,  };

  RecordDisclosureGrantDto._();

  factory RecordDisclosureGrantDto([
    void updates(RecordDisclosureGrantDtoBuilder b),
  ]) = _$RecordDisclosureGrantDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecordDisclosureGrantDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordDisclosureGrantDto> get serializer =>
      _$RecordDisclosureGrantDtoSerializer();
}

class _$RecordDisclosureGrantDtoSerializer
    implements PrimitiveSerializer<RecordDisclosureGrantDto> {
  @override
  final Iterable<Type> types = const [
    RecordDisclosureGrantDto,
    _$RecordDisclosureGrantDto,
  ];

  @override
  final String wireName = r'RecordDisclosureGrantDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordDisclosureGrantDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'purpose_code';
    yield serializers.serialize(
      object.purposeCode,
      specifiedType: const FullType(String),
    );
    yield r'recipient_id';
    yield serializers.serialize(
      object.recipientId,
      specifiedType: const FullType(String),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(RecordDisclosureGrantDtoStatusEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RecordDisclosureGrantDto object, {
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
    required RecordDisclosureGrantDtoBuilder result,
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
        case r'purpose_code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.purposeCode = valueDes;
          break;
        case r'recipient_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.recipientId = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      RecordDisclosureGrantDtoStatusEnum,
                    ),
                  )
                  as RecordDisclosureGrantDtoStatusEnum;
          result.status = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecordDisclosureGrantDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordDisclosureGrantDtoBuilder();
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

class RecordDisclosureGrantDtoStatusEnum extends EnumClass {
  /// withdrawn refuses new disclosure for this exact pair; prior rows are kept
  @BuiltValueEnumConst(wireName: r'granted')
  static const RecordDisclosureGrantDtoStatusEnum granted =
      _$recordDisclosureGrantDtoStatusEnum_granted;

  /// withdrawn refuses new disclosure for this exact pair; prior rows are kept
  @BuiltValueEnumConst(wireName: r'withdrawn')
  static const RecordDisclosureGrantDtoStatusEnum withdrawn =
      _$recordDisclosureGrantDtoStatusEnum_withdrawn;

  static Serializer<RecordDisclosureGrantDtoStatusEnum> get serializer =>
      _$recordDisclosureGrantDtoStatusEnumSerializer;

  const RecordDisclosureGrantDtoStatusEnum._(String name) : super(name);

  static BuiltSet<RecordDisclosureGrantDtoStatusEnum> get values =>
      _$recordDisclosureGrantDtoStatusEnumValues;
  static RecordDisclosureGrantDtoStatusEnum valueOf(String name) =>
      _$recordDisclosureGrantDtoStatusEnumValueOf(name);
}

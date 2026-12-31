//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'register_reopening_view_dto.g.dart';

/// RegisterReopeningViewDto
///
/// Properties:
/// * [reopeningId]
/// * [recordId]
/// * [intentId]
/// * [status] - The status this reopening set
/// * [reason]
/// * [reopenedBy]
/// * [reopenedAt]
@BuiltValue()
abstract class RegisterReopeningViewDto
    implements
        Built<RegisterReopeningViewDto, RegisterReopeningViewDtoBuilder> {
  @BuiltValueField(wireName: r'reopening_id')
  String get reopeningId;

  @BuiltValueField(wireName: r'record_id')
  String get recordId;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// The status this reopening set
  @BuiltValueField(wireName: r'status')
  RegisterReopeningViewDtoStatusEnum get status;
  // enum statusEnum {  submitted,  };

  @BuiltValueField(wireName: r'reason')
  String get reason;

  @BuiltValueField(wireName: r'reopened_by')
  String get reopenedBy;

  @BuiltValueField(wireName: r'reopened_at')
  DateTime get reopenedAt;

  RegisterReopeningViewDto._();

  factory RegisterReopeningViewDto(
          [void updates(RegisterReopeningViewDtoBuilder b)]) =
      _$RegisterReopeningViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RegisterReopeningViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RegisterReopeningViewDto> get serializer =>
      _$RegisterReopeningViewDtoSerializer();
}

class _$RegisterReopeningViewDtoSerializer
    implements PrimitiveSerializer<RegisterReopeningViewDto> {
  @override
  final Iterable<Type> types = const [
    RegisterReopeningViewDto,
    _$RegisterReopeningViewDto
  ];

  @override
  final String wireName = r'RegisterReopeningViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RegisterReopeningViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'reopening_id';
    yield serializers.serialize(
      object.reopeningId,
      specifiedType: const FullType(String),
    );
    yield r'record_id';
    yield serializers.serialize(
      object.recordId,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(RegisterReopeningViewDtoStatusEnum),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    yield r'reopened_by';
    yield serializers.serialize(
      object.reopenedBy,
      specifiedType: const FullType(String),
    );
    yield r'reopened_at';
    yield serializers.serialize(
      object.reopenedAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RegisterReopeningViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required RegisterReopeningViewDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'reopening_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.reopeningId = valueDes;
          break;
        case r'record_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.recordId = valueDes;
          break;
        case r'intent_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.intentId = valueDes;
          break;
        case r'status':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(RegisterReopeningViewDtoStatusEnum),
          ) as RegisterReopeningViewDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'reason':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.reason = valueDes;
          break;
        case r'reopened_by':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.reopenedBy = valueDes;
          break;
        case r'reopened_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.reopenedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RegisterReopeningViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RegisterReopeningViewDtoBuilder();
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

class RegisterReopeningViewDtoStatusEnum extends EnumClass {
  /// The status this reopening set
  @BuiltValueEnumConst(wireName: r'submitted')
  static const RegisterReopeningViewDtoStatusEnum submitted =
      _$registerReopeningViewDtoStatusEnum_submitted;

  static Serializer<RegisterReopeningViewDtoStatusEnum> get serializer =>
      _$registerReopeningViewDtoStatusEnumSerializer;

  const RegisterReopeningViewDtoStatusEnum._(String name) : super(name);

  static BuiltSet<RegisterReopeningViewDtoStatusEnum> get values =>
      _$registerReopeningViewDtoStatusEnumValues;
  static RegisterReopeningViewDtoStatusEnum valueOf(String name) =>
      _$registerReopeningViewDtoStatusEnumValueOf(name);
}

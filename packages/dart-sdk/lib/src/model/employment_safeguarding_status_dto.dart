//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'employment_safeguarding_status_dto.g.dart';

/// EmploymentSafeguardingStatusDto
///
/// Properties:
/// * [id]
/// * [status]
@BuiltValue()
abstract class EmploymentSafeguardingStatusDto
    implements
        Built<
          EmploymentSafeguardingStatusDto,
          EmploymentSafeguardingStatusDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'status')
  EmploymentSafeguardingStatusDtoStatusEnum get status;
  // enum statusEnum {  received,  escalated,  };

  EmploymentSafeguardingStatusDto._();

  factory EmploymentSafeguardingStatusDto([
    void updates(EmploymentSafeguardingStatusDtoBuilder b),
  ]) = _$EmploymentSafeguardingStatusDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(EmploymentSafeguardingStatusDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EmploymentSafeguardingStatusDto> get serializer =>
      _$EmploymentSafeguardingStatusDtoSerializer();
}

class _$EmploymentSafeguardingStatusDtoSerializer
    implements PrimitiveSerializer<EmploymentSafeguardingStatusDto> {
  @override
  final Iterable<Type> types = const [
    EmploymentSafeguardingStatusDto,
    _$EmploymentSafeguardingStatusDto,
  ];

  @override
  final String wireName = r'EmploymentSafeguardingStatusDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EmploymentSafeguardingStatusDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(EmploymentSafeguardingStatusDtoStatusEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    EmploymentSafeguardingStatusDto object, {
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
    required EmploymentSafeguardingStatusDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      EmploymentSafeguardingStatusDtoStatusEnum,
                    ),
                  )
                  as EmploymentSafeguardingStatusDtoStatusEnum;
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
  EmploymentSafeguardingStatusDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = EmploymentSafeguardingStatusDtoBuilder();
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

class EmploymentSafeguardingStatusDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'received')
  static const EmploymentSafeguardingStatusDtoStatusEnum received =
      _$employmentSafeguardingStatusDtoStatusEnum_received;
  @BuiltValueEnumConst(wireName: r'escalated')
  static const EmploymentSafeguardingStatusDtoStatusEnum escalated =
      _$employmentSafeguardingStatusDtoStatusEnum_escalated;

  static Serializer<EmploymentSafeguardingStatusDtoStatusEnum> get serializer =>
      _$employmentSafeguardingStatusDtoStatusEnumSerializer;

  const EmploymentSafeguardingStatusDtoStatusEnum._(String name) : super(name);

  static BuiltSet<EmploymentSafeguardingStatusDtoStatusEnum> get values =>
      _$employmentSafeguardingStatusDtoStatusEnumValues;
  static EmploymentSafeguardingStatusDtoStatusEnum valueOf(String name) =>
      _$employmentSafeguardingStatusDtoStatusEnumValueOf(name);
}

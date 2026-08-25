//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'update_allocation_status_dto.g.dart';

/// UpdateAllocationStatusDto
///
/// Properties:
/// * [status] - Target allocation status
@BuiltValue()
abstract class UpdateAllocationStatusDto
    implements
        Built<UpdateAllocationStatusDto, UpdateAllocationStatusDtoBuilder> {
  /// Target allocation status
  @BuiltValueField(wireName: r'status')
  UpdateAllocationStatusDtoStatusEnum get status;
  // enum statusEnum {  active,  rejected,  };

  UpdateAllocationStatusDto._();

  factory UpdateAllocationStatusDto([
    void updates(UpdateAllocationStatusDtoBuilder b),
  ]) = _$UpdateAllocationStatusDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UpdateAllocationStatusDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UpdateAllocationStatusDto> get serializer =>
      _$UpdateAllocationStatusDtoSerializer();
}

class _$UpdateAllocationStatusDtoSerializer
    implements PrimitiveSerializer<UpdateAllocationStatusDto> {
  @override
  final Iterable<Type> types = const [
    UpdateAllocationStatusDto,
    _$UpdateAllocationStatusDto,
  ];

  @override
  final String wireName = r'UpdateAllocationStatusDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UpdateAllocationStatusDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(UpdateAllocationStatusDtoStatusEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    UpdateAllocationStatusDto object, {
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
    required UpdateAllocationStatusDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      UpdateAllocationStatusDtoStatusEnum,
                    ),
                  )
                  as UpdateAllocationStatusDtoStatusEnum;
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
  UpdateAllocationStatusDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UpdateAllocationStatusDtoBuilder();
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

class UpdateAllocationStatusDtoStatusEnum extends EnumClass {
  /// Target allocation status
  @BuiltValueEnumConst(wireName: r'active')
  static const UpdateAllocationStatusDtoStatusEnum active =
      _$updateAllocationStatusDtoStatusEnum_active;

  /// Target allocation status
  @BuiltValueEnumConst(wireName: r'rejected')
  static const UpdateAllocationStatusDtoStatusEnum rejected =
      _$updateAllocationStatusDtoStatusEnum_rejected;

  static Serializer<UpdateAllocationStatusDtoStatusEnum> get serializer =>
      _$updateAllocationStatusDtoStatusEnumSerializer;

  const UpdateAllocationStatusDtoStatusEnum._(String name) : super(name);

  static BuiltSet<UpdateAllocationStatusDtoStatusEnum> get values =>
      _$updateAllocationStatusDtoStatusEnumValues;
  static UpdateAllocationStatusDtoStatusEnum valueOf(String name) =>
      _$updateAllocationStatusDtoStatusEnumValueOf(name);
}

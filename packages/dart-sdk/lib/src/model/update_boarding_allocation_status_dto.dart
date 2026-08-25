//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'update_boarding_allocation_status_dto.g.dart';

/// UpdateBoardingAllocationStatusDto
///
/// Properties:
/// * [status] - Target status for a pending allocation request
@BuiltValue()
abstract class UpdateBoardingAllocationStatusDto
    implements
        Built<
          UpdateBoardingAllocationStatusDto,
          UpdateBoardingAllocationStatusDtoBuilder
        > {
  /// Target status for a pending allocation request
  @BuiltValueField(wireName: r'status')
  UpdateBoardingAllocationStatusDtoStatusEnum get status;
  // enum statusEnum {  active,  rejected,  };

  UpdateBoardingAllocationStatusDto._();

  factory UpdateBoardingAllocationStatusDto([
    void updates(UpdateBoardingAllocationStatusDtoBuilder b),
  ]) = _$UpdateBoardingAllocationStatusDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UpdateBoardingAllocationStatusDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UpdateBoardingAllocationStatusDto> get serializer =>
      _$UpdateBoardingAllocationStatusDtoSerializer();
}

class _$UpdateBoardingAllocationStatusDtoSerializer
    implements PrimitiveSerializer<UpdateBoardingAllocationStatusDto> {
  @override
  final Iterable<Type> types = const [
    UpdateBoardingAllocationStatusDto,
    _$UpdateBoardingAllocationStatusDto,
  ];

  @override
  final String wireName = r'UpdateBoardingAllocationStatusDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UpdateBoardingAllocationStatusDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(
        UpdateBoardingAllocationStatusDtoStatusEnum,
      ),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    UpdateBoardingAllocationStatusDto object, {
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
    required UpdateBoardingAllocationStatusDtoBuilder result,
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
                      UpdateBoardingAllocationStatusDtoStatusEnum,
                    ),
                  )
                  as UpdateBoardingAllocationStatusDtoStatusEnum;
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
  UpdateBoardingAllocationStatusDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UpdateBoardingAllocationStatusDtoBuilder();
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

class UpdateBoardingAllocationStatusDtoStatusEnum extends EnumClass {
  /// Target status for a pending allocation request
  @BuiltValueEnumConst(wireName: r'active')
  static const UpdateBoardingAllocationStatusDtoStatusEnum active =
      _$updateBoardingAllocationStatusDtoStatusEnum_active;

  /// Target status for a pending allocation request
  @BuiltValueEnumConst(wireName: r'rejected')
  static const UpdateBoardingAllocationStatusDtoStatusEnum rejected =
      _$updateBoardingAllocationStatusDtoStatusEnum_rejected;

  static Serializer<UpdateBoardingAllocationStatusDtoStatusEnum>
  get serializer => _$updateBoardingAllocationStatusDtoStatusEnumSerializer;

  const UpdateBoardingAllocationStatusDtoStatusEnum._(String name)
    : super(name);

  static BuiltSet<UpdateBoardingAllocationStatusDtoStatusEnum> get values =>
      _$updateBoardingAllocationStatusDtoStatusEnumValues;
  static UpdateBoardingAllocationStatusDtoStatusEnum valueOf(String name) =>
      _$updateBoardingAllocationStatusDtoStatusEnumValueOf(name);
}

//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'update_participation_dto.g.dart';

/// UpdateParticipationDto
///
/// Properties:
/// * [role] - Updated role
/// * [status] - Updated status
@BuiltValue()
abstract class UpdateParticipationDto
    implements Built<UpdateParticipationDto, UpdateParticipationDtoBuilder> {
  /// Updated role
  @BuiltValueField(wireName: r'role')
  String? get role;

  /// Updated status
  @BuiltValueField(wireName: r'status')
  UpdateParticipationDtoStatusEnum? get status;
  // enum statusEnum {  active,  inactive,  };

  UpdateParticipationDto._();

  factory UpdateParticipationDto([
    void updates(UpdateParticipationDtoBuilder b),
  ]) = _$UpdateParticipationDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UpdateParticipationDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UpdateParticipationDto> get serializer =>
      _$UpdateParticipationDtoSerializer();
}

class _$UpdateParticipationDtoSerializer
    implements PrimitiveSerializer<UpdateParticipationDto> {
  @override
  final Iterable<Type> types = const [
    UpdateParticipationDto,
    _$UpdateParticipationDto,
  ];

  @override
  final String wireName = r'UpdateParticipationDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UpdateParticipationDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.role != null) {
      yield r'role';
      yield serializers.serialize(
        object.role,
        specifiedType: const FullType(String),
      );
    }
    if (object.status != null) {
      yield r'status';
      yield serializers.serialize(
        object.status,
        specifiedType: const FullType(UpdateParticipationDtoStatusEnum),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    UpdateParticipationDto object, {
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
    required UpdateParticipationDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'role':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.role = valueDes;
          break;
        case r'status':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(UpdateParticipationDtoStatusEnum),
          ) as UpdateParticipationDtoStatusEnum;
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
  UpdateParticipationDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UpdateParticipationDtoBuilder();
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

class UpdateParticipationDtoStatusEnum extends EnumClass {
  /// Updated status
  @BuiltValueEnumConst(wireName: r'active')
  static const UpdateParticipationDtoStatusEnum active =
      _$updateParticipationDtoStatusEnum_active;

  /// Updated status
  @BuiltValueEnumConst(wireName: r'inactive')
  static const UpdateParticipationDtoStatusEnum inactive =
      _$updateParticipationDtoStatusEnum_inactive;

  static Serializer<UpdateParticipationDtoStatusEnum> get serializer =>
      _$updateParticipationDtoStatusEnumSerializer;

  const UpdateParticipationDtoStatusEnum._(String name) : super(name);

  static BuiltSet<UpdateParticipationDtoStatusEnum> get values =>
      _$updateParticipationDtoStatusEnumValues;
  static UpdateParticipationDtoStatusEnum valueOf(String name) =>
      _$updateParticipationDtoStatusEnumValueOf(name);
}

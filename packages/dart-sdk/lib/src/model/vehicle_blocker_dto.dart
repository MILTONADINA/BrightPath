//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'vehicle_blocker_dto.g.dart';

/// VehicleBlockerDto
///
/// Properties:
/// * [code]
/// * [kind] - The evidence kind that is not current
@BuiltValue()
abstract class VehicleBlockerDto
    implements Built<VehicleBlockerDto, VehicleBlockerDtoBuilder> {
  @BuiltValueField(wireName: r'code')
  VehicleBlockerDtoCodeEnum get code;
  // enum codeEnum {  capacity_invalid,  policy_unconfigured,  capacity_stale,  evidence_missing,  evidence_expired,  };

  /// The evidence kind that is not current
  @BuiltValueField(wireName: r'kind')
  String? get kind;

  VehicleBlockerDto._();

  factory VehicleBlockerDto([void updates(VehicleBlockerDtoBuilder b)]) =
      _$VehicleBlockerDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(VehicleBlockerDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<VehicleBlockerDto> get serializer =>
      _$VehicleBlockerDtoSerializer();
}

class _$VehicleBlockerDtoSerializer
    implements PrimitiveSerializer<VehicleBlockerDto> {
  @override
  final Iterable<Type> types = const [VehicleBlockerDto, _$VehicleBlockerDto];

  @override
  final String wireName = r'VehicleBlockerDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    VehicleBlockerDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'code';
    yield serializers.serialize(
      object.code,
      specifiedType: const FullType(VehicleBlockerDtoCodeEnum),
    );
    if (object.kind != null) {
      yield r'kind';
      yield serializers.serialize(
        object.kind,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    VehicleBlockerDto object, {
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
    required VehicleBlockerDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(VehicleBlockerDtoCodeEnum),
                  )
                  as VehicleBlockerDtoCodeEnum;
          result.code = valueDes;
          break;
        case r'kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.kind = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  VehicleBlockerDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = VehicleBlockerDtoBuilder();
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

class VehicleBlockerDtoCodeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'capacity_invalid')
  static const VehicleBlockerDtoCodeEnum capacityInvalid =
      _$vehicleBlockerDtoCodeEnum_capacityInvalid;
  @BuiltValueEnumConst(wireName: r'policy_unconfigured')
  static const VehicleBlockerDtoCodeEnum policyUnconfigured =
      _$vehicleBlockerDtoCodeEnum_policyUnconfigured;
  @BuiltValueEnumConst(wireName: r'capacity_stale')
  static const VehicleBlockerDtoCodeEnum capacityStale =
      _$vehicleBlockerDtoCodeEnum_capacityStale;
  @BuiltValueEnumConst(wireName: r'evidence_missing')
  static const VehicleBlockerDtoCodeEnum evidenceMissing =
      _$vehicleBlockerDtoCodeEnum_evidenceMissing;
  @BuiltValueEnumConst(wireName: r'evidence_expired')
  static const VehicleBlockerDtoCodeEnum evidenceExpired =
      _$vehicleBlockerDtoCodeEnum_evidenceExpired;

  static Serializer<VehicleBlockerDtoCodeEnum> get serializer =>
      _$vehicleBlockerDtoCodeEnumSerializer;

  const VehicleBlockerDtoCodeEnum._(String name) : super(name);

  static BuiltSet<VehicleBlockerDtoCodeEnum> get values =>
      _$vehicleBlockerDtoCodeEnumValues;
  static VehicleBlockerDtoCodeEnum valueOf(String name) =>
      _$vehicleBlockerDtoCodeEnumValueOf(name);
}

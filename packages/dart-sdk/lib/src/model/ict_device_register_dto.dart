//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'ict_device_register_dto.g.dart';

/// IctDeviceRegisterDto
///
/// Properties:
/// * [intentId] - Client intent; a replay returns the first outcome
/// * [organizationId] - Leaf school; must be covered by an ict.inventory.write grant
/// * [assetTag]
/// * [type]
/// * [status]
/// * [location]
/// * [custodianId] - Staff custodian in the same leaf; null = unassigned
@BuiltValue()
abstract class IctDeviceRegisterDto
    implements Built<IctDeviceRegisterDto, IctDeviceRegisterDtoBuilder> {
  /// Client intent; a replay returns the first outcome
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Leaf school; must be covered by an ict.inventory.write grant
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'asset_tag')
  String get assetTag;

  @BuiltValueField(wireName: r'type')
  String get type;

  @BuiltValueField(wireName: r'status')
  IctDeviceRegisterDtoStatusEnum get status;
  // enum statusEnum {  active,  in_repair,  retired,  lost,  };

  @BuiltValueField(wireName: r'location')
  String? get location;

  /// Staff custodian in the same leaf; null = unassigned
  @BuiltValueField(wireName: r'custodian_id')
  String? get custodianId;

  IctDeviceRegisterDto._();

  factory IctDeviceRegisterDto([void updates(IctDeviceRegisterDtoBuilder b)]) =
      _$IctDeviceRegisterDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(IctDeviceRegisterDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<IctDeviceRegisterDto> get serializer =>
      _$IctDeviceRegisterDtoSerializer();
}

class _$IctDeviceRegisterDtoSerializer
    implements PrimitiveSerializer<IctDeviceRegisterDto> {
  @override
  final Iterable<Type> types = const [
    IctDeviceRegisterDto,
    _$IctDeviceRegisterDto,
  ];

  @override
  final String wireName = r'IctDeviceRegisterDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    IctDeviceRegisterDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'asset_tag';
    yield serializers.serialize(
      object.assetTag,
      specifiedType: const FullType(String),
    );
    yield r'type';
    yield serializers.serialize(
      object.type,
      specifiedType: const FullType(String),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(IctDeviceRegisterDtoStatusEnum),
    );
    if (object.location != null) {
      yield r'location';
      yield serializers.serialize(
        object.location,
        specifiedType: const FullType.nullable(String),
      );
    }
    if (object.custodianId != null) {
      yield r'custodian_id';
      yield serializers.serialize(
        object.custodianId,
        specifiedType: const FullType.nullable(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    IctDeviceRegisterDto object, {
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
    required IctDeviceRegisterDtoBuilder result,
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
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'asset_tag':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.assetTag = valueDes;
          break;
        case r'type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.type = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      IctDeviceRegisterDtoStatusEnum,
                    ),
                  )
                  as IctDeviceRegisterDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'location':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.location = valueDes;
          break;
        case r'custodian_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.custodianId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  IctDeviceRegisterDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = IctDeviceRegisterDtoBuilder();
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

class IctDeviceRegisterDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'active')
  static const IctDeviceRegisterDtoStatusEnum active =
      _$ictDeviceRegisterDtoStatusEnum_active;
  @BuiltValueEnumConst(wireName: r'in_repair')
  static const IctDeviceRegisterDtoStatusEnum inRepair =
      _$ictDeviceRegisterDtoStatusEnum_inRepair;
  @BuiltValueEnumConst(wireName: r'retired')
  static const IctDeviceRegisterDtoStatusEnum retired =
      _$ictDeviceRegisterDtoStatusEnum_retired;
  @BuiltValueEnumConst(wireName: r'lost')
  static const IctDeviceRegisterDtoStatusEnum lost =
      _$ictDeviceRegisterDtoStatusEnum_lost;

  static Serializer<IctDeviceRegisterDtoStatusEnum> get serializer =>
      _$ictDeviceRegisterDtoStatusEnumSerializer;

  const IctDeviceRegisterDtoStatusEnum._(String name) : super(name);

  static BuiltSet<IctDeviceRegisterDtoStatusEnum> get values =>
      _$ictDeviceRegisterDtoStatusEnumValues;
  static IctDeviceRegisterDtoStatusEnum valueOf(String name) =>
      _$ictDeviceRegisterDtoStatusEnumValueOf(name);
}

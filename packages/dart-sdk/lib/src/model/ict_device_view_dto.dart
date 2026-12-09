//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'ict_device_view_dto.g.dart';

/// IctDeviceViewDto
///
/// Properties:
/// * [id]
/// * [organizationId]
/// * [assetTag]
/// * [type]
/// * [status]
/// * [currentCustodianId]
/// * [location]
/// * [version]
/// * [createdAt]
/// * [updatedAt]
@BuiltValue()
abstract class IctDeviceViewDto
    implements Built<IctDeviceViewDto, IctDeviceViewDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'asset_tag')
  String get assetTag;

  @BuiltValueField(wireName: r'type')
  String get type;

  @BuiltValueField(wireName: r'status')
  IctDeviceViewDtoStatusEnum get status;
  // enum statusEnum {  active,  in_repair,  retired,  lost,  };

  @BuiltValueField(wireName: r'current_custodian_id')
  String? get currentCustodianId;

  @BuiltValueField(wireName: r'location')
  String? get location;

  @BuiltValueField(wireName: r'version')
  int get version;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  @BuiltValueField(wireName: r'updated_at')
  DateTime get updatedAt;

  IctDeviceViewDto._();

  factory IctDeviceViewDto([void updates(IctDeviceViewDtoBuilder b)]) =
      _$IctDeviceViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(IctDeviceViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<IctDeviceViewDto> get serializer =>
      _$IctDeviceViewDtoSerializer();
}

class _$IctDeviceViewDtoSerializer
    implements PrimitiveSerializer<IctDeviceViewDto> {
  @override
  final Iterable<Type> types = const [IctDeviceViewDto, _$IctDeviceViewDto];

  @override
  final String wireName = r'IctDeviceViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    IctDeviceViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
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
      specifiedType: const FullType(IctDeviceViewDtoStatusEnum),
    );
    yield r'current_custodian_id';
    yield object.currentCustodianId == null
        ? null
        : serializers.serialize(
            object.currentCustodianId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'location';
    yield object.location == null
        ? null
        : serializers.serialize(
            object.location,
            specifiedType: const FullType.nullable(String),
          );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(int),
    );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'updated_at';
    yield serializers.serialize(
      object.updatedAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    IctDeviceViewDto object, {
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
    required IctDeviceViewDtoBuilder result,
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
                    specifiedType: const FullType(IctDeviceViewDtoStatusEnum),
                  )
                  as IctDeviceViewDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'current_custodian_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.currentCustodianId = valueDes;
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
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.version = valueDes;
          break;
        case r'created_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.createdAt = valueDes;
          break;
        case r'updated_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.updatedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  IctDeviceViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = IctDeviceViewDtoBuilder();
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

class IctDeviceViewDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'active')
  static const IctDeviceViewDtoStatusEnum active =
      _$ictDeviceViewDtoStatusEnum_active;
  @BuiltValueEnumConst(wireName: r'in_repair')
  static const IctDeviceViewDtoStatusEnum inRepair =
      _$ictDeviceViewDtoStatusEnum_inRepair;
  @BuiltValueEnumConst(wireName: r'retired')
  static const IctDeviceViewDtoStatusEnum retired =
      _$ictDeviceViewDtoStatusEnum_retired;
  @BuiltValueEnumConst(wireName: r'lost')
  static const IctDeviceViewDtoStatusEnum lost =
      _$ictDeviceViewDtoStatusEnum_lost;

  static Serializer<IctDeviceViewDtoStatusEnum> get serializer =>
      _$ictDeviceViewDtoStatusEnumSerializer;

  const IctDeviceViewDtoStatusEnum._(String name) : super(name);

  static BuiltSet<IctDeviceViewDtoStatusEnum> get values =>
      _$ictDeviceViewDtoStatusEnumValues;
  static IctDeviceViewDtoStatusEnum valueOf(String name) =>
      _$ictDeviceViewDtoStatusEnumValueOf(name);
}

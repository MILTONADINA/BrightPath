//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_maintenance_request_dto.g.dart';

/// CreateMaintenanceRequestDto
///
/// Properties:
/// * [title]
/// * [description]
/// * [category]
/// * [priority]
/// * [location]
/// * [organizationId] - School (organization) the work order belongs to. Required unless the caller or tenant has exactly one school.
/// * [assetId] - FR-006: the asset the work order is for; it must be in the same school.
@BuiltValue()
abstract class CreateMaintenanceRequestDto
    implements
        Built<CreateMaintenanceRequestDto, CreateMaintenanceRequestDtoBuilder> {
  @BuiltValueField(wireName: r'title')
  String get title;

  @BuiltValueField(wireName: r'description')
  String? get description;

  @BuiltValueField(wireName: r'category')
  String get category;

  @BuiltValueField(wireName: r'priority')
  CreateMaintenanceRequestDtoPriorityEnum get priority;
  // enum priorityEnum {  low,  normal,  high,  urgent,  };

  @BuiltValueField(wireName: r'location')
  String? get location;

  /// School (organization) the work order belongs to. Required unless the caller or tenant has exactly one school.
  @BuiltValueField(wireName: r'organization_id')
  String? get organizationId;

  /// FR-006: the asset the work order is for; it must be in the same school.
  @BuiltValueField(wireName: r'asset_id')
  String? get assetId;

  CreateMaintenanceRequestDto._();

  factory CreateMaintenanceRequestDto([
    void updates(CreateMaintenanceRequestDtoBuilder b),
  ]) = _$CreateMaintenanceRequestDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateMaintenanceRequestDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateMaintenanceRequestDto> get serializer =>
      _$CreateMaintenanceRequestDtoSerializer();
}

class _$CreateMaintenanceRequestDtoSerializer
    implements PrimitiveSerializer<CreateMaintenanceRequestDto> {
  @override
  final Iterable<Type> types = const [
    CreateMaintenanceRequestDto,
    _$CreateMaintenanceRequestDto,
  ];

  @override
  final String wireName = r'CreateMaintenanceRequestDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateMaintenanceRequestDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'title';
    yield serializers.serialize(
      object.title,
      specifiedType: const FullType(String),
    );
    if (object.description != null) {
      yield r'description';
      yield serializers.serialize(
        object.description,
        specifiedType: const FullType(String),
      );
    }
    yield r'category';
    yield serializers.serialize(
      object.category,
      specifiedType: const FullType(String),
    );
    yield r'priority';
    yield serializers.serialize(
      object.priority,
      specifiedType: const FullType(CreateMaintenanceRequestDtoPriorityEnum),
    );
    if (object.location != null) {
      yield r'location';
      yield serializers.serialize(
        object.location,
        specifiedType: const FullType(String),
      );
    }
    if (object.organizationId != null) {
      yield r'organization_id';
      yield serializers.serialize(
        object.organizationId,
        specifiedType: const FullType(String),
      );
    }
    if (object.assetId != null) {
      yield r'asset_id';
      yield serializers.serialize(
        object.assetId,
        specifiedType: const FullType.nullable(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateMaintenanceRequestDto object, {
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
    required CreateMaintenanceRequestDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'title':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.title = valueDes;
          break;
        case r'description':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.description = valueDes;
          break;
        case r'category':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.category = valueDes;
          break;
        case r'priority':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      CreateMaintenanceRequestDtoPriorityEnum,
                    ),
                  )
                  as CreateMaintenanceRequestDtoPriorityEnum;
          result.priority = valueDes;
          break;
        case r'location':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.location = valueDes;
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
        case r'asset_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.assetId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateMaintenanceRequestDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateMaintenanceRequestDtoBuilder();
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

class CreateMaintenanceRequestDtoPriorityEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'low')
  static const CreateMaintenanceRequestDtoPriorityEnum low =
      _$createMaintenanceRequestDtoPriorityEnum_low;
  @BuiltValueEnumConst(wireName: r'normal')
  static const CreateMaintenanceRequestDtoPriorityEnum normal =
      _$createMaintenanceRequestDtoPriorityEnum_normal;
  @BuiltValueEnumConst(wireName: r'high')
  static const CreateMaintenanceRequestDtoPriorityEnum high =
      _$createMaintenanceRequestDtoPriorityEnum_high;
  @BuiltValueEnumConst(wireName: r'urgent')
  static const CreateMaintenanceRequestDtoPriorityEnum urgent =
      _$createMaintenanceRequestDtoPriorityEnum_urgent;

  static Serializer<CreateMaintenanceRequestDtoPriorityEnum> get serializer =>
      _$createMaintenanceRequestDtoPriorityEnumSerializer;

  const CreateMaintenanceRequestDtoPriorityEnum._(String name) : super(name);

  static BuiltSet<CreateMaintenanceRequestDtoPriorityEnum> get values =>
      _$createMaintenanceRequestDtoPriorityEnumValues;
  static CreateMaintenanceRequestDtoPriorityEnum valueOf(String name) =>
      _$createMaintenanceRequestDtoPriorityEnumValueOf(name);
}

//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tenancy_lifecycle_school_create_response_dto.g.dart';

/// TenancyLifecycleSchoolCreateResponseDto
///
/// Properties:
/// * [id] - Server effect id of the creation
/// * [tenantId]
/// * [groupRootId]
/// * [organizationId] - New leaf organization id
/// * [schoolId] - The paired school profile id
/// * [displayName]
/// * [schoolType]
/// * [intentId]
/// * [createdAt]
@BuiltValue()
abstract class TenancyLifecycleSchoolCreateResponseDto
    implements
        Built<
          TenancyLifecycleSchoolCreateResponseDto,
          TenancyLifecycleSchoolCreateResponseDtoBuilder
        > {
  /// Server effect id of the creation
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'group_root_id')
  String get groupRootId;

  /// New leaf organization id
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// The paired school profile id
  @BuiltValueField(wireName: r'school_id')
  String get schoolId;

  @BuiltValueField(wireName: r'display_name')
  String get displayName;

  @BuiltValueField(wireName: r'school_type')
  TenancyLifecycleSchoolCreateResponseDtoSchoolTypeEnum get schoolType;
  // enum schoolTypeEnum {  pre_primary,  primary,  secondary,  tertiary,  k12,  };

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  TenancyLifecycleSchoolCreateResponseDto._();

  factory TenancyLifecycleSchoolCreateResponseDto([
    void updates(TenancyLifecycleSchoolCreateResponseDtoBuilder b),
  ]) = _$TenancyLifecycleSchoolCreateResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TenancyLifecycleSchoolCreateResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TenancyLifecycleSchoolCreateResponseDto> get serializer =>
      _$TenancyLifecycleSchoolCreateResponseDtoSerializer();
}

class _$TenancyLifecycleSchoolCreateResponseDtoSerializer
    implements PrimitiveSerializer<TenancyLifecycleSchoolCreateResponseDto> {
  @override
  final Iterable<Type> types = const [
    TenancyLifecycleSchoolCreateResponseDto,
    _$TenancyLifecycleSchoolCreateResponseDto,
  ];

  @override
  final String wireName = r'TenancyLifecycleSchoolCreateResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TenancyLifecycleSchoolCreateResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'tenant_id';
    yield serializers.serialize(
      object.tenantId,
      specifiedType: const FullType(String),
    );
    yield r'group_root_id';
    yield serializers.serialize(
      object.groupRootId,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'school_id';
    yield serializers.serialize(
      object.schoolId,
      specifiedType: const FullType(String),
    );
    yield r'display_name';
    yield serializers.serialize(
      object.displayName,
      specifiedType: const FullType(String),
    );
    yield r'school_type';
    yield serializers.serialize(
      object.schoolType,
      specifiedType: const FullType(
        TenancyLifecycleSchoolCreateResponseDtoSchoolTypeEnum,
      ),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TenancyLifecycleSchoolCreateResponseDto object, {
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
    required TenancyLifecycleSchoolCreateResponseDtoBuilder result,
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
        case r'tenant_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.tenantId = valueDes;
          break;
        case r'group_root_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.groupRootId = valueDes;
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
        case r'school_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.schoolId = valueDes;
          break;
        case r'display_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.displayName = valueDes;
          break;
        case r'school_type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TenancyLifecycleSchoolCreateResponseDtoSchoolTypeEnum,
                    ),
                  )
                  as TenancyLifecycleSchoolCreateResponseDtoSchoolTypeEnum;
          result.schoolType = valueDes;
          break;
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TenancyLifecycleSchoolCreateResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TenancyLifecycleSchoolCreateResponseDtoBuilder();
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

class TenancyLifecycleSchoolCreateResponseDtoSchoolTypeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'pre_primary')
  static const TenancyLifecycleSchoolCreateResponseDtoSchoolTypeEnum
  prePrimary =
      _$tenancyLifecycleSchoolCreateResponseDtoSchoolTypeEnum_prePrimary;
  @BuiltValueEnumConst(wireName: r'primary')
  static const TenancyLifecycleSchoolCreateResponseDtoSchoolTypeEnum primary =
      _$tenancyLifecycleSchoolCreateResponseDtoSchoolTypeEnum_primary;
  @BuiltValueEnumConst(wireName: r'secondary')
  static const TenancyLifecycleSchoolCreateResponseDtoSchoolTypeEnum secondary =
      _$tenancyLifecycleSchoolCreateResponseDtoSchoolTypeEnum_secondary;
  @BuiltValueEnumConst(wireName: r'tertiary')
  static const TenancyLifecycleSchoolCreateResponseDtoSchoolTypeEnum tertiary =
      _$tenancyLifecycleSchoolCreateResponseDtoSchoolTypeEnum_tertiary;
  @BuiltValueEnumConst(wireName: r'k12')
  static const TenancyLifecycleSchoolCreateResponseDtoSchoolTypeEnum k12 =
      _$tenancyLifecycleSchoolCreateResponseDtoSchoolTypeEnum_k12;

  static Serializer<TenancyLifecycleSchoolCreateResponseDtoSchoolTypeEnum>
  get serializer =>
      _$tenancyLifecycleSchoolCreateResponseDtoSchoolTypeEnumSerializer;

  const TenancyLifecycleSchoolCreateResponseDtoSchoolTypeEnum._(String name)
    : super(name);

  static BuiltSet<TenancyLifecycleSchoolCreateResponseDtoSchoolTypeEnum>
  get values => _$tenancyLifecycleSchoolCreateResponseDtoSchoolTypeEnumValues;
  static TenancyLifecycleSchoolCreateResponseDtoSchoolTypeEnum valueOf(
    String name,
  ) => _$tenancyLifecycleSchoolCreateResponseDtoSchoolTypeEnumValueOf(name);
}

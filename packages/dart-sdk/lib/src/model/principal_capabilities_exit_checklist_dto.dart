//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/principal_capabilities_exit_work_item_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'principal_capabilities_exit_checklist_dto.g.dart';

/// PrincipalCapabilitiesExitChecklistDto
///
/// Properties:
/// * [id]
/// * [organizationId]
/// * [principalId]
/// * [effectiveAt] - Effective exit boundary
/// * [status]
/// * [createdAt]
/// * [updatedAt]
/// * [items] - One entry per work item, each with its own state
@BuiltValue()
abstract class PrincipalCapabilitiesExitChecklistDto
    implements
        Built<
          PrincipalCapabilitiesExitChecklistDto,
          PrincipalCapabilitiesExitChecklistDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'principal_id')
  String get principalId;

  /// Effective exit boundary
  @BuiltValueField(wireName: r'effective_at')
  DateTime get effectiveAt;

  @BuiltValueField(wireName: r'status')
  PrincipalCapabilitiesExitChecklistDtoStatusEnum get status;
  // enum statusEnum {  SCHEDULED,  FENCED,  ATTENTION,  };

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  @BuiltValueField(wireName: r'updated_at')
  DateTime get updatedAt;

  /// One entry per work item, each with its own state
  @BuiltValueField(wireName: r'items')
  BuiltList<PrincipalCapabilitiesExitWorkItemDto> get items;

  PrincipalCapabilitiesExitChecklistDto._();

  factory PrincipalCapabilitiesExitChecklistDto([
    void updates(PrincipalCapabilitiesExitChecklistDtoBuilder b),
  ]) = _$PrincipalCapabilitiesExitChecklistDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PrincipalCapabilitiesExitChecklistDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PrincipalCapabilitiesExitChecklistDto> get serializer =>
      _$PrincipalCapabilitiesExitChecklistDtoSerializer();
}

class _$PrincipalCapabilitiesExitChecklistDtoSerializer
    implements PrimitiveSerializer<PrincipalCapabilitiesExitChecklistDto> {
  @override
  final Iterable<Type> types = const [
    PrincipalCapabilitiesExitChecklistDto,
    _$PrincipalCapabilitiesExitChecklistDto,
  ];

  @override
  final String wireName = r'PrincipalCapabilitiesExitChecklistDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PrincipalCapabilitiesExitChecklistDto object, {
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
    yield r'principal_id';
    yield serializers.serialize(
      object.principalId,
      specifiedType: const FullType(String),
    );
    yield r'effective_at';
    yield serializers.serialize(
      object.effectiveAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(
        PrincipalCapabilitiesExitChecklistDtoStatusEnum,
      ),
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
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType: const FullType(BuiltList, [
        FullType(PrincipalCapabilitiesExitWorkItemDto),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PrincipalCapabilitiesExitChecklistDto object, {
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
    required PrincipalCapabilitiesExitChecklistDtoBuilder result,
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
        case r'principal_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.principalId = valueDes;
          break;
        case r'effective_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.effectiveAt = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      PrincipalCapabilitiesExitChecklistDtoStatusEnum,
                    ),
                  )
                  as PrincipalCapabilitiesExitChecklistDtoStatusEnum;
          result.status = valueDes;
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
        case r'items':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(PrincipalCapabilitiesExitWorkItemDto),
                    ]),
                  )
                  as BuiltList<PrincipalCapabilitiesExitWorkItemDto>;
          result.items.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PrincipalCapabilitiesExitChecklistDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PrincipalCapabilitiesExitChecklistDtoBuilder();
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

class PrincipalCapabilitiesExitChecklistDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'SCHEDULED')
  static const PrincipalCapabilitiesExitChecklistDtoStatusEnum SCHEDULED =
      _$principalCapabilitiesExitChecklistDtoStatusEnum_SCHEDULED;
  @BuiltValueEnumConst(wireName: r'FENCED')
  static const PrincipalCapabilitiesExitChecklistDtoStatusEnum FENCED =
      _$principalCapabilitiesExitChecklistDtoStatusEnum_FENCED;
  @BuiltValueEnumConst(wireName: r'ATTENTION')
  static const PrincipalCapabilitiesExitChecklistDtoStatusEnum ATTENTION =
      _$principalCapabilitiesExitChecklistDtoStatusEnum_ATTENTION;

  static Serializer<PrincipalCapabilitiesExitChecklistDtoStatusEnum>
  get serializer => _$principalCapabilitiesExitChecklistDtoStatusEnumSerializer;

  const PrincipalCapabilitiesExitChecklistDtoStatusEnum._(String name)
    : super(name);

  static BuiltSet<PrincipalCapabilitiesExitChecklistDtoStatusEnum> get values =>
      _$principalCapabilitiesExitChecklistDtoStatusEnumValues;
  static PrincipalCapabilitiesExitChecklistDtoStatusEnum valueOf(String name) =>
      _$principalCapabilitiesExitChecklistDtoStatusEnumValueOf(name);
}

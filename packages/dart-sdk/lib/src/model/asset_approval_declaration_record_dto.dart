//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'asset_approval_declaration_record_dto.g.dart';

/// AssetApprovalDeclarationRecordDto
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [organizationId]
/// * [classCode]
/// * [versionNo]
/// * [approverActors]
/// * [statuses]
/// * [separationOfDuties]
/// * [offlineSemantics]
/// * [safetySemantics]
/// * [accountingSemantics]
/// * [recipeDigest]
/// * [intentId]
/// * [intentDigest]
/// * [declaredBy]
/// * [createdAt]
@BuiltValue()
abstract class AssetApprovalDeclarationRecordDto
    implements
        Built<
          AssetApprovalDeclarationRecordDto,
          AssetApprovalDeclarationRecordDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'class_code')
  String get classCode;

  @BuiltValueField(wireName: r'version_no')
  num get versionNo;

  @BuiltValueField(wireName: r'approver_actors')
  BuiltList<String> get approverActors;

  @BuiltValueField(wireName: r'statuses')
  BuiltList<String> get statuses;

  @BuiltValueField(wireName: r'separation_of_duties')
  bool get separationOfDuties;

  @BuiltValueField(wireName: r'offline_semantics')
  String get offlineSemantics;

  @BuiltValueField(wireName: r'safety_semantics')
  String get safetySemantics;

  @BuiltValueField(wireName: r'accounting_semantics')
  String get accountingSemantics;

  @BuiltValueField(wireName: r'recipe_digest')
  String get recipeDigest;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'intent_digest')
  String get intentDigest;

  @BuiltValueField(wireName: r'declared_by')
  String get declaredBy;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  AssetApprovalDeclarationRecordDto._();

  factory AssetApprovalDeclarationRecordDto([
    void updates(AssetApprovalDeclarationRecordDtoBuilder b),
  ]) = _$AssetApprovalDeclarationRecordDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssetApprovalDeclarationRecordDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssetApprovalDeclarationRecordDto> get serializer =>
      _$AssetApprovalDeclarationRecordDtoSerializer();
}

class _$AssetApprovalDeclarationRecordDtoSerializer
    implements PrimitiveSerializer<AssetApprovalDeclarationRecordDto> {
  @override
  final Iterable<Type> types = const [
    AssetApprovalDeclarationRecordDto,
    _$AssetApprovalDeclarationRecordDto,
  ];

  @override
  final String wireName = r'AssetApprovalDeclarationRecordDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssetApprovalDeclarationRecordDto object, {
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
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'class_code';
    yield serializers.serialize(
      object.classCode,
      specifiedType: const FullType(String),
    );
    yield r'version_no';
    yield serializers.serialize(
      object.versionNo,
      specifiedType: const FullType(num),
    );
    yield r'approver_actors';
    yield serializers.serialize(
      object.approverActors,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'statuses';
    yield serializers.serialize(
      object.statuses,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'separation_of_duties';
    yield serializers.serialize(
      object.separationOfDuties,
      specifiedType: const FullType(bool),
    );
    yield r'offline_semantics';
    yield serializers.serialize(
      object.offlineSemantics,
      specifiedType: const FullType(String),
    );
    yield r'safety_semantics';
    yield serializers.serialize(
      object.safetySemantics,
      specifiedType: const FullType(String),
    );
    yield r'accounting_semantics';
    yield serializers.serialize(
      object.accountingSemantics,
      specifiedType: const FullType(String),
    );
    yield r'recipe_digest';
    yield serializers.serialize(
      object.recipeDigest,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'intent_digest';
    yield serializers.serialize(
      object.intentDigest,
      specifiedType: const FullType(String),
    );
    yield r'declared_by';
    yield serializers.serialize(
      object.declaredBy,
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
    AssetApprovalDeclarationRecordDto object, {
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
    required AssetApprovalDeclarationRecordDtoBuilder result,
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
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'class_code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.classCode = valueDes;
          break;
        case r'version_no':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.versionNo = valueDes;
          break;
        case r'approver_actors':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.approverActors.replace(valueDes);
          break;
        case r'statuses':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.statuses.replace(valueDes);
          break;
        case r'separation_of_duties':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.separationOfDuties = valueDes;
          break;
        case r'offline_semantics':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.offlineSemantics = valueDes;
          break;
        case r'safety_semantics':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.safetySemantics = valueDes;
          break;
        case r'accounting_semantics':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.accountingSemantics = valueDes;
          break;
        case r'recipe_digest':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.recipeDigest = valueDes;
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
        case r'intent_digest':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentDigest = valueDes;
          break;
        case r'declared_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.declaredBy = valueDes;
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
  AssetApprovalDeclarationRecordDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssetApprovalDeclarationRecordDtoBuilder();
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

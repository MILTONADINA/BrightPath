//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'asset_approval_declaration_dto.g.dart';

/// AssetApprovalDeclarationDto
///
/// Properties:
/// * [intentId] - Stable operation id
/// * [organizationId]
/// * [approverActors]
/// * [statuses]
/// * [separationOfDuties] - Whether requester and approver must differ
/// * [offlineSemantics]
/// * [safetySemantics]
/// * [accountingSemantics]
@BuiltValue()
abstract class AssetApprovalDeclarationDto
    implements
        Built<AssetApprovalDeclarationDto, AssetApprovalDeclarationDtoBuilder> {
  /// Stable operation id
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'organizationId')
  String get organizationId;

  @BuiltValueField(wireName: r'approverActors')
  BuiltList<String> get approverActors;

  @BuiltValueField(wireName: r'statuses')
  BuiltList<String> get statuses;

  /// Whether requester and approver must differ
  @BuiltValueField(wireName: r'separationOfDuties')
  bool get separationOfDuties;

  @BuiltValueField(wireName: r'offlineSemantics')
  String get offlineSemantics;

  @BuiltValueField(wireName: r'safetySemantics')
  String get safetySemantics;

  @BuiltValueField(wireName: r'accountingSemantics')
  String get accountingSemantics;

  AssetApprovalDeclarationDto._();

  factory AssetApprovalDeclarationDto([
    void updates(AssetApprovalDeclarationDtoBuilder b),
  ]) = _$AssetApprovalDeclarationDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssetApprovalDeclarationDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssetApprovalDeclarationDto> get serializer =>
      _$AssetApprovalDeclarationDtoSerializer();
}

class _$AssetApprovalDeclarationDtoSerializer
    implements PrimitiveSerializer<AssetApprovalDeclarationDto> {
  @override
  final Iterable<Type> types = const [
    AssetApprovalDeclarationDto,
    _$AssetApprovalDeclarationDto,
  ];

  @override
  final String wireName = r'AssetApprovalDeclarationDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssetApprovalDeclarationDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'organizationId';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'approverActors';
    yield serializers.serialize(
      object.approverActors,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'statuses';
    yield serializers.serialize(
      object.statuses,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'separationOfDuties';
    yield serializers.serialize(
      object.separationOfDuties,
      specifiedType: const FullType(bool),
    );
    yield r'offlineSemantics';
    yield serializers.serialize(
      object.offlineSemantics,
      specifiedType: const FullType(String),
    );
    yield r'safetySemantics';
    yield serializers.serialize(
      object.safetySemantics,
      specifiedType: const FullType(String),
    );
    yield r'accountingSemantics';
    yield serializers.serialize(
      object.accountingSemantics,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AssetApprovalDeclarationDto object, {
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
    required AssetApprovalDeclarationDtoBuilder result,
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
        case r'organizationId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'approverActors':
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
        case r'separationOfDuties':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.separationOfDuties = valueDes;
          break;
        case r'offlineSemantics':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.offlineSemantics = valueDes;
          break;
        case r'safetySemantics':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.safetySemantics = valueDes;
          break;
        case r'accountingSemantics':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.accountingSemantics = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AssetApprovalDeclarationDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssetApprovalDeclarationDtoBuilder();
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

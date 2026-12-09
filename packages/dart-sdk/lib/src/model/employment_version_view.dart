//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'employment_version_view.g.dart';

/// EmploymentVersionView
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [organizationId]
/// * [employmentId]
/// * [version]
/// * [effectiveFrom] - Calendar date column, serialized as midnight UTC
/// * [effectiveTo] - Calendar date column, serialized as midnight UTC
/// * [termsRef]
/// * [proofClass]
/// * [proofIssuer]
/// * [proofDate] - Calendar date column, serialized as midnight UTC
/// * [reason]
/// * [actorId]
/// * [priorVersionId]
/// * [intentId]
/// * [createdAt]
@BuiltValue()
abstract class EmploymentVersionView
    implements Built<EmploymentVersionView, EmploymentVersionViewBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'employment_id')
  String get employmentId;

  @BuiltValueField(wireName: r'version')
  int get version;

  /// Calendar date column, serialized as midnight UTC
  @BuiltValueField(wireName: r'effective_from')
  DateTime get effectiveFrom;

  /// Calendar date column, serialized as midnight UTC
  @BuiltValueField(wireName: r'effective_to')
  DateTime? get effectiveTo;

  @BuiltValueField(wireName: r'terms_ref')
  String? get termsRef;

  @BuiltValueField(wireName: r'proof_class')
  String get proofClass;

  @BuiltValueField(wireName: r'proof_issuer')
  String get proofIssuer;

  /// Calendar date column, serialized as midnight UTC
  @BuiltValueField(wireName: r'proof_date')
  DateTime get proofDate;

  @BuiltValueField(wireName: r'reason')
  String? get reason;

  @BuiltValueField(wireName: r'actor_id')
  String get actorId;

  @BuiltValueField(wireName: r'prior_version_id')
  String? get priorVersionId;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  EmploymentVersionView._();

  factory EmploymentVersionView([
    void updates(EmploymentVersionViewBuilder b),
  ]) = _$EmploymentVersionView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(EmploymentVersionViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EmploymentVersionView> get serializer =>
      _$EmploymentVersionViewSerializer();
}

class _$EmploymentVersionViewSerializer
    implements PrimitiveSerializer<EmploymentVersionView> {
  @override
  final Iterable<Type> types = const [
    EmploymentVersionView,
    _$EmploymentVersionView,
  ];

  @override
  final String wireName = r'EmploymentVersionView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EmploymentVersionView object, {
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
    yield r'employment_id';
    yield serializers.serialize(
      object.employmentId,
      specifiedType: const FullType(String),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(int),
    );
    yield r'effective_from';
    yield serializers.serialize(
      object.effectiveFrom,
      specifiedType: const FullType(DateTime),
    );
    yield r'effective_to';
    yield object.effectiveTo == null
        ? null
        : serializers.serialize(
            object.effectiveTo,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'terms_ref';
    yield object.termsRef == null
        ? null
        : serializers.serialize(
            object.termsRef,
            specifiedType: const FullType.nullable(String),
          );
    yield r'proof_class';
    yield serializers.serialize(
      object.proofClass,
      specifiedType: const FullType(String),
    );
    yield r'proof_issuer';
    yield serializers.serialize(
      object.proofIssuer,
      specifiedType: const FullType(String),
    );
    yield r'proof_date';
    yield serializers.serialize(
      object.proofDate,
      specifiedType: const FullType(DateTime),
    );
    yield r'reason';
    yield object.reason == null
        ? null
        : serializers.serialize(
            object.reason,
            specifiedType: const FullType.nullable(String),
          );
    yield r'actor_id';
    yield serializers.serialize(
      object.actorId,
      specifiedType: const FullType(String),
    );
    yield r'prior_version_id';
    yield object.priorVersionId == null
        ? null
        : serializers.serialize(
            object.priorVersionId,
            specifiedType: const FullType.nullable(String),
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
    EmploymentVersionView object, {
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
    required EmploymentVersionViewBuilder result,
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
        case r'employment_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.employmentId = valueDes;
          break;
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.version = valueDes;
          break;
        case r'effective_from':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.effectiveFrom = valueDes;
          break;
        case r'effective_to':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.effectiveTo = valueDes;
          break;
        case r'terms_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.termsRef = valueDes;
          break;
        case r'proof_class':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.proofClass = valueDes;
          break;
        case r'proof_issuer':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.proofIssuer = valueDes;
          break;
        case r'proof_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.proofDate = valueDes;
          break;
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.reason = valueDes;
          break;
        case r'actor_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.actorId = valueDes;
          break;
        case r'prior_version_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.priorVersionId = valueDes;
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
  EmploymentVersionView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = EmploymentVersionViewBuilder();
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

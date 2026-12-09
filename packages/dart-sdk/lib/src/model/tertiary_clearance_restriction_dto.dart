//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_clearance_restriction_dto.g.dart';

/// TertiaryClearanceRestrictionDto
///
/// Properties:
/// * [organizationId] - School (organization) leaf
/// * [intentId] - Client intent id for idempotent replay
/// * [learnerRef]
/// * [kind]
/// * [policyVersionId] - Exact clearance policy version
/// * [restrictionScope] - Restriction scope; may not exceed the policy minimum impact
/// * [supersedesId] - The record this supersedes (required once one exists)
@BuiltValue()
abstract class TertiaryClearanceRestrictionDto
    implements
        Built<
          TertiaryClearanceRestrictionDto,
          TertiaryClearanceRestrictionDtoBuilder
        > {
  /// School (organization) leaf
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// Client intent id for idempotent replay
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'learner_ref')
  String get learnerRef;

  @BuiltValueField(wireName: r'kind')
  TertiaryClearanceRestrictionDtoKindEnum get kind;
  // enum kindEnum {  debt,  library,  accommodation,  ceremony_logistics,  };

  /// Exact clearance policy version
  @BuiltValueField(wireName: r'policy_version_id')
  String get policyVersionId;

  /// Restriction scope; may not exceed the policy minimum impact
  @BuiltValueField(wireName: r'restriction_scope')
  String get restrictionScope;

  /// The record this supersedes (required once one exists)
  @BuiltValueField(wireName: r'supersedes_id')
  String? get supersedesId;

  TertiaryClearanceRestrictionDto._();

  factory TertiaryClearanceRestrictionDto([
    void updates(TertiaryClearanceRestrictionDtoBuilder b),
  ]) = _$TertiaryClearanceRestrictionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryClearanceRestrictionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryClearanceRestrictionDto> get serializer =>
      _$TertiaryClearanceRestrictionDtoSerializer();
}

class _$TertiaryClearanceRestrictionDtoSerializer
    implements PrimitiveSerializer<TertiaryClearanceRestrictionDto> {
  @override
  final Iterable<Type> types = const [
    TertiaryClearanceRestrictionDto,
    _$TertiaryClearanceRestrictionDto,
  ];

  @override
  final String wireName = r'TertiaryClearanceRestrictionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryClearanceRestrictionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'learner_ref';
    yield serializers.serialize(
      object.learnerRef,
      specifiedType: const FullType(String),
    );
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(TertiaryClearanceRestrictionDtoKindEnum),
    );
    yield r'policy_version_id';
    yield serializers.serialize(
      object.policyVersionId,
      specifiedType: const FullType(String),
    );
    yield r'restriction_scope';
    yield serializers.serialize(
      object.restrictionScope,
      specifiedType: const FullType(String),
    );
    if (object.supersedesId != null) {
      yield r'supersedes_id';
      yield serializers.serialize(
        object.supersedesId,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryClearanceRestrictionDto object, {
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
    required TertiaryClearanceRestrictionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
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
        case r'learner_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.learnerRef = valueDes;
          break;
        case r'kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TertiaryClearanceRestrictionDtoKindEnum,
                    ),
                  )
                  as TertiaryClearanceRestrictionDtoKindEnum;
          result.kind = valueDes;
          break;
        case r'policy_version_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.policyVersionId = valueDes;
          break;
        case r'restriction_scope':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.restrictionScope = valueDes;
          break;
        case r'supersedes_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.supersedesId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TertiaryClearanceRestrictionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryClearanceRestrictionDtoBuilder();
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

class TertiaryClearanceRestrictionDtoKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'debt')
  static const TertiaryClearanceRestrictionDtoKindEnum debt =
      _$tertiaryClearanceRestrictionDtoKindEnum_debt;
  @BuiltValueEnumConst(wireName: r'library')
  static const TertiaryClearanceRestrictionDtoKindEnum library_ =
      _$tertiaryClearanceRestrictionDtoKindEnum_library_;
  @BuiltValueEnumConst(wireName: r'accommodation')
  static const TertiaryClearanceRestrictionDtoKindEnum accommodation =
      _$tertiaryClearanceRestrictionDtoKindEnum_accommodation;
  @BuiltValueEnumConst(wireName: r'ceremony_logistics')
  static const TertiaryClearanceRestrictionDtoKindEnum ceremonyLogistics =
      _$tertiaryClearanceRestrictionDtoKindEnum_ceremonyLogistics;

  static Serializer<TertiaryClearanceRestrictionDtoKindEnum> get serializer =>
      _$tertiaryClearanceRestrictionDtoKindEnumSerializer;

  const TertiaryClearanceRestrictionDtoKindEnum._(String name) : super(name);

  static BuiltSet<TertiaryClearanceRestrictionDtoKindEnum> get values =>
      _$tertiaryClearanceRestrictionDtoKindEnumValues;
  static TertiaryClearanceRestrictionDtoKindEnum valueOf(String name) =>
      _$tertiaryClearanceRestrictionDtoKindEnumValueOf(name);
}

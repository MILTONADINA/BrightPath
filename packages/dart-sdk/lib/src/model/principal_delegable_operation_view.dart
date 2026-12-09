//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'principal_delegable_operation_view.g.dart';

/// PrincipalDelegableOperationView
///
/// Properties:
/// * [operationId]
/// * [scopeKind]
/// * [organizationId]
/// * [forbiddenPurposes]
/// * [purposes]
/// * [effectiveTo]
/// * [mfaCondition]
/// * [grantId]
@BuiltValue()
abstract class PrincipalDelegableOperationView
    implements
        Built<
          PrincipalDelegableOperationView,
          PrincipalDelegableOperationViewBuilder
        > {
  @BuiltValueField(wireName: r'operationId')
  String get operationId;

  @BuiltValueField(wireName: r'scopeKind')
  PrincipalDelegableOperationViewScopeKindEnum get scopeKind;
  // enum scopeKindEnum {  SCHOOL,  TENANT,  };

  @BuiltValueField(wireName: r'organizationId')
  String? get organizationId;

  @BuiltValueField(wireName: r'forbiddenPurposes')
  BuiltList<String> get forbiddenPurposes;

  @BuiltValueField(wireName: r'purposes')
  BuiltList<String> get purposes;

  @BuiltValueField(wireName: r'effectiveTo')
  DateTime? get effectiveTo;

  @BuiltValueField(wireName: r'mfaCondition')
  String get mfaCondition;

  @BuiltValueField(wireName: r'grantId')
  String get grantId;

  PrincipalDelegableOperationView._();

  factory PrincipalDelegableOperationView([
    void updates(PrincipalDelegableOperationViewBuilder b),
  ]) = _$PrincipalDelegableOperationView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PrincipalDelegableOperationViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PrincipalDelegableOperationView> get serializer =>
      _$PrincipalDelegableOperationViewSerializer();
}

class _$PrincipalDelegableOperationViewSerializer
    implements PrimitiveSerializer<PrincipalDelegableOperationView> {
  @override
  final Iterable<Type> types = const [
    PrincipalDelegableOperationView,
    _$PrincipalDelegableOperationView,
  ];

  @override
  final String wireName = r'PrincipalDelegableOperationView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PrincipalDelegableOperationView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'operationId';
    yield serializers.serialize(
      object.operationId,
      specifiedType: const FullType(String),
    );
    yield r'scopeKind';
    yield serializers.serialize(
      object.scopeKind,
      specifiedType: const FullType(
        PrincipalDelegableOperationViewScopeKindEnum,
      ),
    );
    yield r'organizationId';
    yield object.organizationId == null
        ? null
        : serializers.serialize(
            object.organizationId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'forbiddenPurposes';
    yield serializers.serialize(
      object.forbiddenPurposes,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'purposes';
    yield serializers.serialize(
      object.purposes,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'effectiveTo';
    yield object.effectiveTo == null
        ? null
        : serializers.serialize(
            object.effectiveTo,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'mfaCondition';
    yield serializers.serialize(
      object.mfaCondition,
      specifiedType: const FullType(String),
    );
    yield r'grantId';
    yield serializers.serialize(
      object.grantId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PrincipalDelegableOperationView object, {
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
    required PrincipalDelegableOperationViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'operationId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.operationId = valueDes;
          break;
        case r'scopeKind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      PrincipalDelegableOperationViewScopeKindEnum,
                    ),
                  )
                  as PrincipalDelegableOperationViewScopeKindEnum;
          result.scopeKind = valueDes;
          break;
        case r'organizationId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.organizationId = valueDes;
          break;
        case r'forbiddenPurposes':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.forbiddenPurposes.replace(valueDes);
          break;
        case r'purposes':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.purposes.replace(valueDes);
          break;
        case r'effectiveTo':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.effectiveTo = valueDes;
          break;
        case r'mfaCondition':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.mfaCondition = valueDes;
          break;
        case r'grantId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.grantId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PrincipalDelegableOperationView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PrincipalDelegableOperationViewBuilder();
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

class PrincipalDelegableOperationViewScopeKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'SCHOOL')
  static const PrincipalDelegableOperationViewScopeKindEnum SCHOOL =
      _$principalDelegableOperationViewScopeKindEnum_SCHOOL;
  @BuiltValueEnumConst(wireName: r'TENANT')
  static const PrincipalDelegableOperationViewScopeKindEnum TENANT =
      _$principalDelegableOperationViewScopeKindEnum_TENANT;

  static Serializer<PrincipalDelegableOperationViewScopeKindEnum>
  get serializer => _$principalDelegableOperationViewScopeKindEnumSerializer;

  const PrincipalDelegableOperationViewScopeKindEnum._(String name)
    : super(name);

  static BuiltSet<PrincipalDelegableOperationViewScopeKindEnum> get values =>
      _$principalDelegableOperationViewScopeKindEnumValues;
  static PrincipalDelegableOperationViewScopeKindEnum valueOf(String name) =>
      _$principalDelegableOperationViewScopeKindEnumValueOf(name);
}

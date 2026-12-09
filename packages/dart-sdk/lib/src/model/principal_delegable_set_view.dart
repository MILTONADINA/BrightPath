//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/principal_delegable_operation_view.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'principal_delegable_set_view.g.dart';

/// PrincipalDelegableSetView
///
/// Properties:
/// * [canIssue]
/// * [scopeKind]
/// * [organizationId]
/// * [operations]
/// * [authorityStamp] - Stale-grantor stamp to send back when issuing
@BuiltValue()
abstract class PrincipalDelegableSetView
    implements
        Built<PrincipalDelegableSetView, PrincipalDelegableSetViewBuilder> {
  @BuiltValueField(wireName: r'canIssue')
  bool get canIssue;

  @BuiltValueField(wireName: r'scopeKind')
  PrincipalDelegableSetViewScopeKindEnum get scopeKind;
  // enum scopeKindEnum {  SCHOOL,  TENANT,  };

  @BuiltValueField(wireName: r'organizationId')
  String? get organizationId;

  @BuiltValueField(wireName: r'operations')
  BuiltList<PrincipalDelegableOperationView> get operations;

  /// Stale-grantor stamp to send back when issuing
  @BuiltValueField(wireName: r'authorityStamp')
  String get authorityStamp;

  PrincipalDelegableSetView._();

  factory PrincipalDelegableSetView([
    void updates(PrincipalDelegableSetViewBuilder b),
  ]) = _$PrincipalDelegableSetView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PrincipalDelegableSetViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PrincipalDelegableSetView> get serializer =>
      _$PrincipalDelegableSetViewSerializer();
}

class _$PrincipalDelegableSetViewSerializer
    implements PrimitiveSerializer<PrincipalDelegableSetView> {
  @override
  final Iterable<Type> types = const [
    PrincipalDelegableSetView,
    _$PrincipalDelegableSetView,
  ];

  @override
  final String wireName = r'PrincipalDelegableSetView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PrincipalDelegableSetView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'canIssue';
    yield serializers.serialize(
      object.canIssue,
      specifiedType: const FullType(bool),
    );
    yield r'scopeKind';
    yield serializers.serialize(
      object.scopeKind,
      specifiedType: const FullType(PrincipalDelegableSetViewScopeKindEnum),
    );
    yield r'organizationId';
    yield object.organizationId == null
        ? null
        : serializers.serialize(
            object.organizationId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'operations';
    yield serializers.serialize(
      object.operations,
      specifiedType: const FullType(BuiltList, [
        FullType(PrincipalDelegableOperationView),
      ]),
    );
    yield r'authorityStamp';
    yield serializers.serialize(
      object.authorityStamp,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PrincipalDelegableSetView object, {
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
    required PrincipalDelegableSetViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'canIssue':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.canIssue = valueDes;
          break;
        case r'scopeKind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      PrincipalDelegableSetViewScopeKindEnum,
                    ),
                  )
                  as PrincipalDelegableSetViewScopeKindEnum;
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
        case r'operations':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(PrincipalDelegableOperationView),
                    ]),
                  )
                  as BuiltList<PrincipalDelegableOperationView>;
          result.operations.replace(valueDes);
          break;
        case r'authorityStamp':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.authorityStamp = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PrincipalDelegableSetView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PrincipalDelegableSetViewBuilder();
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

class PrincipalDelegableSetViewScopeKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'SCHOOL')
  static const PrincipalDelegableSetViewScopeKindEnum SCHOOL =
      _$principalDelegableSetViewScopeKindEnum_SCHOOL;
  @BuiltValueEnumConst(wireName: r'TENANT')
  static const PrincipalDelegableSetViewScopeKindEnum TENANT =
      _$principalDelegableSetViewScopeKindEnum_TENANT;

  static Serializer<PrincipalDelegableSetViewScopeKindEnum> get serializer =>
      _$principalDelegableSetViewScopeKindEnumSerializer;

  const PrincipalDelegableSetViewScopeKindEnum._(String name) : super(name);

  static BuiltSet<PrincipalDelegableSetViewScopeKindEnum> get values =>
      _$principalDelegableSetViewScopeKindEnumValues;
  static PrincipalDelegableSetViewScopeKindEnum valueOf(String name) =>
      _$principalDelegableSetViewScopeKindEnumValueOf(name);
}

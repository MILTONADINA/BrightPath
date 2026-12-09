//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'principal_composer_options_view.g.dart';

/// PrincipalComposerOptionsView
///
/// Properties:
/// * [organizationId]
/// * [scopeKind]
/// * [operations]
/// * [authorityStamp]
@BuiltValue()
abstract class PrincipalComposerOptionsView
    implements
        Built<
          PrincipalComposerOptionsView,
          PrincipalComposerOptionsViewBuilder
        > {
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'scope_kind')
  PrincipalComposerOptionsViewScopeKindEnum get scopeKind;
  // enum scopeKindEnum {  SCHOOL,  };

  @BuiltValueField(wireName: r'operations')
  BuiltList<String> get operations;

  @BuiltValueField(wireName: r'authority_stamp')
  String get authorityStamp;

  PrincipalComposerOptionsView._();

  factory PrincipalComposerOptionsView([
    void updates(PrincipalComposerOptionsViewBuilder b),
  ]) = _$PrincipalComposerOptionsView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PrincipalComposerOptionsViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PrincipalComposerOptionsView> get serializer =>
      _$PrincipalComposerOptionsViewSerializer();
}

class _$PrincipalComposerOptionsViewSerializer
    implements PrimitiveSerializer<PrincipalComposerOptionsView> {
  @override
  final Iterable<Type> types = const [
    PrincipalComposerOptionsView,
    _$PrincipalComposerOptionsView,
  ];

  @override
  final String wireName = r'PrincipalComposerOptionsView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PrincipalComposerOptionsView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'scope_kind';
    yield serializers.serialize(
      object.scopeKind,
      specifiedType: const FullType(PrincipalComposerOptionsViewScopeKindEnum),
    );
    yield r'operations';
    yield serializers.serialize(
      object.operations,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'authority_stamp';
    yield serializers.serialize(
      object.authorityStamp,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PrincipalComposerOptionsView object, {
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
    required PrincipalComposerOptionsViewBuilder result,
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
        case r'scope_kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      PrincipalComposerOptionsViewScopeKindEnum,
                    ),
                  )
                  as PrincipalComposerOptionsViewScopeKindEnum;
          result.scopeKind = valueDes;
          break;
        case r'operations':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.operations.replace(valueDes);
          break;
        case r'authority_stamp':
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
  PrincipalComposerOptionsView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PrincipalComposerOptionsViewBuilder();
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

class PrincipalComposerOptionsViewScopeKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'SCHOOL')
  static const PrincipalComposerOptionsViewScopeKindEnum SCHOOL =
      _$principalComposerOptionsViewScopeKindEnum_SCHOOL;

  static Serializer<PrincipalComposerOptionsViewScopeKindEnum> get serializer =>
      _$principalComposerOptionsViewScopeKindEnumSerializer;

  const PrincipalComposerOptionsViewScopeKindEnum._(String name) : super(name);

  static BuiltSet<PrincipalComposerOptionsViewScopeKindEnum> get values =>
      _$principalComposerOptionsViewScopeKindEnumValues;
  static PrincipalComposerOptionsViewScopeKindEnum valueOf(String name) =>
      _$principalComposerOptionsViewScopeKindEnumValueOf(name);
}

//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'principal_custom_role_component_view.g.dart';

/// PrincipalCustomRoleComponentView
///
/// Properties:
/// * [operations]
/// * [purposes]
/// * [forbiddenPurposes]
@BuiltValue()
abstract class PrincipalCustomRoleComponentView
    implements
        Built<
          PrincipalCustomRoleComponentView,
          PrincipalCustomRoleComponentViewBuilder
        > {
  @BuiltValueField(wireName: r'operations')
  BuiltList<String> get operations;

  @BuiltValueField(wireName: r'purposes')
  BuiltList<String> get purposes;

  @BuiltValueField(wireName: r'forbidden_purposes')
  BuiltList<String> get forbiddenPurposes;

  PrincipalCustomRoleComponentView._();

  factory PrincipalCustomRoleComponentView([
    void updates(PrincipalCustomRoleComponentViewBuilder b),
  ]) = _$PrincipalCustomRoleComponentView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PrincipalCustomRoleComponentViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PrincipalCustomRoleComponentView> get serializer =>
      _$PrincipalCustomRoleComponentViewSerializer();
}

class _$PrincipalCustomRoleComponentViewSerializer
    implements PrimitiveSerializer<PrincipalCustomRoleComponentView> {
  @override
  final Iterable<Type> types = const [
    PrincipalCustomRoleComponentView,
    _$PrincipalCustomRoleComponentView,
  ];

  @override
  final String wireName = r'PrincipalCustomRoleComponentView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PrincipalCustomRoleComponentView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'operations';
    yield serializers.serialize(
      object.operations,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'purposes';
    yield serializers.serialize(
      object.purposes,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'forbidden_purposes';
    yield serializers.serialize(
      object.forbiddenPurposes,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PrincipalCustomRoleComponentView object, {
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
    required PrincipalCustomRoleComponentViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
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
        case r'forbidden_purposes':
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PrincipalCustomRoleComponentView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PrincipalCustomRoleComponentViewBuilder();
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

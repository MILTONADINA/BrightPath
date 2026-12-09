//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_policy_version_item_view.g.dart';

/// TertiaryPolicyVersionItemView
///
/// Properties:
/// * [id]
/// * [policyKind]
/// * [versionNo]
/// * [status]
/// * [body]
@BuiltValue()
abstract class TertiaryPolicyVersionItemView
    implements
        Built<
          TertiaryPolicyVersionItemView,
          TertiaryPolicyVersionItemViewBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'policy_kind')
  String get policyKind;

  @BuiltValueField(wireName: r'version_no')
  int get versionNo;

  @BuiltValueField(wireName: r'status')
  String get status;

  @BuiltValueField(wireName: r'body')
  BuiltMap<String, JsonObject?> get body;

  TertiaryPolicyVersionItemView._();

  factory TertiaryPolicyVersionItemView([
    void updates(TertiaryPolicyVersionItemViewBuilder b),
  ]) = _$TertiaryPolicyVersionItemView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryPolicyVersionItemViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryPolicyVersionItemView> get serializer =>
      _$TertiaryPolicyVersionItemViewSerializer();
}

class _$TertiaryPolicyVersionItemViewSerializer
    implements PrimitiveSerializer<TertiaryPolicyVersionItemView> {
  @override
  final Iterable<Type> types = const [
    TertiaryPolicyVersionItemView,
    _$TertiaryPolicyVersionItemView,
  ];

  @override
  final String wireName = r'TertiaryPolicyVersionItemView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryPolicyVersionItemView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'policy_kind';
    yield serializers.serialize(
      object.policyKind,
      specifiedType: const FullType(String),
    );
    yield r'version_no';
    yield serializers.serialize(
      object.versionNo,
      specifiedType: const FullType(int),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(String),
    );
    yield r'body';
    yield serializers.serialize(
      object.body,
      specifiedType: const FullType(BuiltMap, [
        FullType(String),
        FullType.nullable(JsonObject),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryPolicyVersionItemView object, {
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
    required TertiaryPolicyVersionItemViewBuilder result,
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
        case r'policy_kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.policyKind = valueDes;
          break;
        case r'version_no':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.versionNo = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.status = valueDes;
          break;
        case r'body':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltMap, [
                      FullType(String),
                      FullType.nullable(JsonObject),
                    ]),
                  )
                  as BuiltMap<String, JsonObject?>;
          result.body.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TertiaryPolicyVersionItemView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryPolicyVersionItemViewBuilder();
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

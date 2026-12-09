//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/privacy_correction_propagation_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'privacy_correction_link_view.g.dart';

/// PrivacyCorrectionLinkView
///
/// Properties:
/// * [id]
/// * [factDomain]
/// * [supersededFactRef]
/// * [newFactRef]
/// * [propagation]
/// * [createdAt]
@BuiltValue()
abstract class PrivacyCorrectionLinkView
    implements
        Built<PrivacyCorrectionLinkView, PrivacyCorrectionLinkViewBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'fact_domain')
  String get factDomain;

  @BuiltValueField(wireName: r'superseded_fact_ref')
  String get supersededFactRef;

  @BuiltValueField(wireName: r'new_fact_ref')
  String get newFactRef;

  @BuiltValueField(wireName: r'propagation')
  BuiltList<PrivacyCorrectionPropagationView> get propagation;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  PrivacyCorrectionLinkView._();

  factory PrivacyCorrectionLinkView([
    void updates(PrivacyCorrectionLinkViewBuilder b),
  ]) = _$PrivacyCorrectionLinkView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PrivacyCorrectionLinkViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PrivacyCorrectionLinkView> get serializer =>
      _$PrivacyCorrectionLinkViewSerializer();
}

class _$PrivacyCorrectionLinkViewSerializer
    implements PrimitiveSerializer<PrivacyCorrectionLinkView> {
  @override
  final Iterable<Type> types = const [
    PrivacyCorrectionLinkView,
    _$PrivacyCorrectionLinkView,
  ];

  @override
  final String wireName = r'PrivacyCorrectionLinkView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PrivacyCorrectionLinkView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'fact_domain';
    yield serializers.serialize(
      object.factDomain,
      specifiedType: const FullType(String),
    );
    yield r'superseded_fact_ref';
    yield serializers.serialize(
      object.supersededFactRef,
      specifiedType: const FullType(String),
    );
    yield r'new_fact_ref';
    yield serializers.serialize(
      object.newFactRef,
      specifiedType: const FullType(String),
    );
    yield r'propagation';
    yield serializers.serialize(
      object.propagation,
      specifiedType: const FullType(BuiltList, [
        FullType(PrivacyCorrectionPropagationView),
      ]),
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
    PrivacyCorrectionLinkView object, {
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
    required PrivacyCorrectionLinkViewBuilder result,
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
        case r'fact_domain':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.factDomain = valueDes;
          break;
        case r'superseded_fact_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.supersededFactRef = valueDes;
          break;
        case r'new_fact_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.newFactRef = valueDes;
          break;
        case r'propagation':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(PrivacyCorrectionPropagationView),
                    ]),
                  )
                  as BuiltList<PrivacyCorrectionPropagationView>;
          result.propagation.replace(valueDes);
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
  PrivacyCorrectionLinkView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PrivacyCorrectionLinkViewBuilder();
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

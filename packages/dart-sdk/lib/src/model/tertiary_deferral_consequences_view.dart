//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_deferral_consequences_view.g.dart';

/// TertiaryDeferralConsequencesView
///
/// Properties:
/// * [deferralId]
/// * [consequences] - Consequences copied from the approved policy at decision time
/// * [revalidation] - Revalidation receipt; present on a reinstatement only
@BuiltValue()
abstract class TertiaryDeferralConsequencesView
    implements
        Built<
          TertiaryDeferralConsequencesView,
          TertiaryDeferralConsequencesViewBuilder
        > {
  @BuiltValueField(wireName: r'deferral_id')
  String get deferralId;

  /// Consequences copied from the approved policy at decision time
  @BuiltValueField(wireName: r'consequences')
  BuiltMap<String, JsonObject?> get consequences;

  /// Revalidation receipt; present on a reinstatement only
  @BuiltValueField(wireName: r'revalidation')
  BuiltMap<String, JsonObject?>? get revalidation;

  TertiaryDeferralConsequencesView._();

  factory TertiaryDeferralConsequencesView([
    void updates(TertiaryDeferralConsequencesViewBuilder b),
  ]) = _$TertiaryDeferralConsequencesView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryDeferralConsequencesViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryDeferralConsequencesView> get serializer =>
      _$TertiaryDeferralConsequencesViewSerializer();
}

class _$TertiaryDeferralConsequencesViewSerializer
    implements PrimitiveSerializer<TertiaryDeferralConsequencesView> {
  @override
  final Iterable<Type> types = const [
    TertiaryDeferralConsequencesView,
    _$TertiaryDeferralConsequencesView,
  ];

  @override
  final String wireName = r'TertiaryDeferralConsequencesView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryDeferralConsequencesView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'deferral_id';
    yield serializers.serialize(
      object.deferralId,
      specifiedType: const FullType(String),
    );
    yield r'consequences';
    yield serializers.serialize(
      object.consequences,
      specifiedType: const FullType(BuiltMap, [
        FullType(String),
        FullType.nullable(JsonObject),
      ]),
    );
    yield r'revalidation';
    yield object.revalidation == null
        ? null
        : serializers.serialize(
            object.revalidation,
            specifiedType: const FullType.nullable(BuiltMap, [
              FullType(String),
              FullType.nullable(JsonObject),
            ]),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryDeferralConsequencesView object, {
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
    required TertiaryDeferralConsequencesViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'deferral_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.deferralId = valueDes;
          break;
        case r'consequences':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltMap, [
                      FullType(String),
                      FullType.nullable(JsonObject),
                    ]),
                  )
                  as BuiltMap<String, JsonObject?>;
          result.consequences.replace(valueDes);
          break;
        case r'revalidation':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(BuiltMap, [
                      FullType(String),
                      FullType.nullable(JsonObject),
                    ]),
                  )
                  as BuiltMap<String, JsonObject?>?;
          if (valueDes == null) continue;
          result.revalidation.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TertiaryDeferralConsequencesView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryDeferralConsequencesViewBuilder();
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

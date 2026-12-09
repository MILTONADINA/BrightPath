//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'clinical_emergency_action_view.g.dart';

/// ClinicalEmergencyActionView
///
/// Properties:
/// * [id]
/// * [reviewState]
/// * [dispatchState]
/// * [replayed]
@BuiltValue()
abstract class ClinicalEmergencyActionView
    implements
        Built<ClinicalEmergencyActionView, ClinicalEmergencyActionViewBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'review_state')
  String get reviewState;

  @BuiltValueField(wireName: r'dispatch_state')
  String get dispatchState;

  @BuiltValueField(wireName: r'replayed')
  bool get replayed;

  ClinicalEmergencyActionView._();

  factory ClinicalEmergencyActionView([
    void updates(ClinicalEmergencyActionViewBuilder b),
  ]) = _$ClinicalEmergencyActionView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ClinicalEmergencyActionViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ClinicalEmergencyActionView> get serializer =>
      _$ClinicalEmergencyActionViewSerializer();
}

class _$ClinicalEmergencyActionViewSerializer
    implements PrimitiveSerializer<ClinicalEmergencyActionView> {
  @override
  final Iterable<Type> types = const [
    ClinicalEmergencyActionView,
    _$ClinicalEmergencyActionView,
  ];

  @override
  final String wireName = r'ClinicalEmergencyActionView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ClinicalEmergencyActionView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'review_state';
    yield serializers.serialize(
      object.reviewState,
      specifiedType: const FullType(String),
    );
    yield r'dispatch_state';
    yield serializers.serialize(
      object.dispatchState,
      specifiedType: const FullType(String),
    );
    yield r'replayed';
    yield serializers.serialize(
      object.replayed,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ClinicalEmergencyActionView object, {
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
    required ClinicalEmergencyActionViewBuilder result,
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
        case r'review_state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reviewState = valueDes;
          break;
        case r'dispatch_state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.dispatchState = valueDes;
          break;
        case r'replayed':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.replayed = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ClinicalEmergencyActionView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ClinicalEmergencyActionViewBuilder();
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

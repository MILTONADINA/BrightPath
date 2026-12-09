//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'conduct_allegation_intake_view.g.dart';

/// ConductAllegationIntakeView
///
/// Properties:
/// * [allegationId]
/// * [learnerStatus]
/// * [triageStatus]
/// * [manualResponseRequired]
/// * [replayed]
@BuiltValue()
abstract class ConductAllegationIntakeView
    implements
        Built<ConductAllegationIntakeView, ConductAllegationIntakeViewBuilder> {
  @BuiltValueField(wireName: r'allegation_id')
  String get allegationId;

  @BuiltValueField(wireName: r'learner_status')
  String get learnerStatus;

  @BuiltValueField(wireName: r'triage_status')
  String get triageStatus;

  @BuiltValueField(wireName: r'manual_response_required')
  bool get manualResponseRequired;

  @BuiltValueField(wireName: r'replayed')
  bool get replayed;

  ConductAllegationIntakeView._();

  factory ConductAllegationIntakeView([
    void updates(ConductAllegationIntakeViewBuilder b),
  ]) = _$ConductAllegationIntakeView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ConductAllegationIntakeViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ConductAllegationIntakeView> get serializer =>
      _$ConductAllegationIntakeViewSerializer();
}

class _$ConductAllegationIntakeViewSerializer
    implements PrimitiveSerializer<ConductAllegationIntakeView> {
  @override
  final Iterable<Type> types = const [
    ConductAllegationIntakeView,
    _$ConductAllegationIntakeView,
  ];

  @override
  final String wireName = r'ConductAllegationIntakeView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ConductAllegationIntakeView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'allegation_id';
    yield serializers.serialize(
      object.allegationId,
      specifiedType: const FullType(String),
    );
    yield r'learner_status';
    yield serializers.serialize(
      object.learnerStatus,
      specifiedType: const FullType(String),
    );
    yield r'triage_status';
    yield serializers.serialize(
      object.triageStatus,
      specifiedType: const FullType(String),
    );
    yield r'manual_response_required';
    yield serializers.serialize(
      object.manualResponseRequired,
      specifiedType: const FullType(bool),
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
    ConductAllegationIntakeView object, {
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
    required ConductAllegationIntakeViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'allegation_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.allegationId = valueDes;
          break;
        case r'learner_status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.learnerStatus = valueDes;
          break;
        case r'triage_status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.triageStatus = valueDes;
          break;
        case r'manual_response_required':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.manualResponseRequired = valueDes;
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
  ConductAllegationIntakeView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ConductAllegationIntakeViewBuilder();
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

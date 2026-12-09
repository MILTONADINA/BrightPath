//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'clinical_screening_observation_view.g.dart';

/// ClinicalScreeningObservationView
///
/// Properties:
/// * [id]
/// * [observationGroupId]
/// * [versionNo]
/// * [reviewState]
/// * [reviewReasonCodes]
/// * [replayed]
@BuiltValue()
abstract class ClinicalScreeningObservationView
    implements
        Built<
          ClinicalScreeningObservationView,
          ClinicalScreeningObservationViewBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'observation_group_id')
  String get observationGroupId;

  @BuiltValueField(wireName: r'version_no')
  int get versionNo;

  @BuiltValueField(wireName: r'review_state')
  String get reviewState;

  @BuiltValueField(wireName: r'review_reason_codes')
  BuiltList<String> get reviewReasonCodes;

  @BuiltValueField(wireName: r'replayed')
  bool get replayed;

  ClinicalScreeningObservationView._();

  factory ClinicalScreeningObservationView([
    void updates(ClinicalScreeningObservationViewBuilder b),
  ]) = _$ClinicalScreeningObservationView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ClinicalScreeningObservationViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ClinicalScreeningObservationView> get serializer =>
      _$ClinicalScreeningObservationViewSerializer();
}

class _$ClinicalScreeningObservationViewSerializer
    implements PrimitiveSerializer<ClinicalScreeningObservationView> {
  @override
  final Iterable<Type> types = const [
    ClinicalScreeningObservationView,
    _$ClinicalScreeningObservationView,
  ];

  @override
  final String wireName = r'ClinicalScreeningObservationView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ClinicalScreeningObservationView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'observation_group_id';
    yield serializers.serialize(
      object.observationGroupId,
      specifiedType: const FullType(String),
    );
    yield r'version_no';
    yield serializers.serialize(
      object.versionNo,
      specifiedType: const FullType(int),
    );
    yield r'review_state';
    yield serializers.serialize(
      object.reviewState,
      specifiedType: const FullType(String),
    );
    yield r'review_reason_codes';
    yield serializers.serialize(
      object.reviewReasonCodes,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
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
    ClinicalScreeningObservationView object, {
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
    required ClinicalScreeningObservationViewBuilder result,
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
        case r'observation_group_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.observationGroupId = valueDes;
          break;
        case r'version_no':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.versionNo = valueDes;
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
        case r'review_reason_codes':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.reviewReasonCodes.replace(valueDes);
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
  ClinicalScreeningObservationView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ClinicalScreeningObservationViewBuilder();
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

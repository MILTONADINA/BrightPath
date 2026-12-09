//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/tertiary_packet_evidence_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_reviewer_packet_view.g.dart';

/// TertiaryReviewerPacketView
///
/// Properties:
/// * [id]
/// * [offeringId]
/// * [applicantRef]
/// * [status]
/// * [version]
/// * [evidenceStatus]
/// * [criteriaVersionId]
/// * [reviewerConflicted]
/// * [evidence] - Empty when the reviewer is conflicted
@BuiltValue()
abstract class TertiaryReviewerPacketView
    implements
        Built<TertiaryReviewerPacketView, TertiaryReviewerPacketViewBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'offering_id')
  String get offeringId;

  @BuiltValueField(wireName: r'applicant_ref')
  String get applicantRef;

  @BuiltValueField(wireName: r'status')
  String get status;

  @BuiltValueField(wireName: r'version')
  int get version;

  @BuiltValueField(wireName: r'evidence_status')
  String get evidenceStatus;

  @BuiltValueField(wireName: r'criteria_version_id')
  String? get criteriaVersionId;

  @BuiltValueField(wireName: r'reviewer_conflicted')
  bool get reviewerConflicted;

  /// Empty when the reviewer is conflicted
  @BuiltValueField(wireName: r'evidence')
  BuiltList<TertiaryPacketEvidenceView> get evidence;

  TertiaryReviewerPacketView._();

  factory TertiaryReviewerPacketView([
    void updates(TertiaryReviewerPacketViewBuilder b),
  ]) = _$TertiaryReviewerPacketView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryReviewerPacketViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryReviewerPacketView> get serializer =>
      _$TertiaryReviewerPacketViewSerializer();
}

class _$TertiaryReviewerPacketViewSerializer
    implements PrimitiveSerializer<TertiaryReviewerPacketView> {
  @override
  final Iterable<Type> types = const [
    TertiaryReviewerPacketView,
    _$TertiaryReviewerPacketView,
  ];

  @override
  final String wireName = r'TertiaryReviewerPacketView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryReviewerPacketView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'offering_id';
    yield serializers.serialize(
      object.offeringId,
      specifiedType: const FullType(String),
    );
    yield r'applicant_ref';
    yield serializers.serialize(
      object.applicantRef,
      specifiedType: const FullType(String),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(String),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(int),
    );
    yield r'evidence_status';
    yield serializers.serialize(
      object.evidenceStatus,
      specifiedType: const FullType(String),
    );
    yield r'criteria_version_id';
    yield object.criteriaVersionId == null
        ? null
        : serializers.serialize(
            object.criteriaVersionId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'reviewer_conflicted';
    yield serializers.serialize(
      object.reviewerConflicted,
      specifiedType: const FullType(bool),
    );
    yield r'evidence';
    yield serializers.serialize(
      object.evidence,
      specifiedType: const FullType(BuiltList, [
        FullType(TertiaryPacketEvidenceView),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryReviewerPacketView object, {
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
    required TertiaryReviewerPacketViewBuilder result,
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
        case r'offering_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.offeringId = valueDes;
          break;
        case r'applicant_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.applicantRef = valueDes;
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
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.version = valueDes;
          break;
        case r'evidence_status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.evidenceStatus = valueDes;
          break;
        case r'criteria_version_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.criteriaVersionId = valueDes;
          break;
        case r'reviewer_conflicted':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.reviewerConflicted = valueDes;
          break;
        case r'evidence':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(TertiaryPacketEvidenceView),
                    ]),
                  )
                  as BuiltList<TertiaryPacketEvidenceView>;
          result.evidence.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TertiaryReviewerPacketView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryReviewerPacketViewBuilder();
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

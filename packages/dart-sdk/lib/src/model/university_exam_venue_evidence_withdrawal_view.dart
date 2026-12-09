//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'university_exam_venue_evidence_withdrawal_view.g.dart';

/// UniversityExamVenueEvidenceWithdrawalView
///
/// Properties:
/// * [id]
/// * [withdrawn]
@BuiltValue()
abstract class UniversityExamVenueEvidenceWithdrawalView
    implements
        Built<
          UniversityExamVenueEvidenceWithdrawalView,
          UniversityExamVenueEvidenceWithdrawalViewBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'withdrawn')
  bool get withdrawn;

  UniversityExamVenueEvidenceWithdrawalView._();

  factory UniversityExamVenueEvidenceWithdrawalView([
    void updates(UniversityExamVenueEvidenceWithdrawalViewBuilder b),
  ]) = _$UniversityExamVenueEvidenceWithdrawalView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UniversityExamVenueEvidenceWithdrawalViewBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UniversityExamVenueEvidenceWithdrawalView> get serializer =>
      _$UniversityExamVenueEvidenceWithdrawalViewSerializer();
}

class _$UniversityExamVenueEvidenceWithdrawalViewSerializer
    implements PrimitiveSerializer<UniversityExamVenueEvidenceWithdrawalView> {
  @override
  final Iterable<Type> types = const [
    UniversityExamVenueEvidenceWithdrawalView,
    _$UniversityExamVenueEvidenceWithdrawalView,
  ];

  @override
  final String wireName = r'UniversityExamVenueEvidenceWithdrawalView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UniversityExamVenueEvidenceWithdrawalView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'withdrawn';
    yield serializers.serialize(
      object.withdrawn,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    UniversityExamVenueEvidenceWithdrawalView object, {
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
    required UniversityExamVenueEvidenceWithdrawalViewBuilder result,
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
        case r'withdrawn':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.withdrawn = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UniversityExamVenueEvidenceWithdrawalView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UniversityExamVenueEvidenceWithdrawalViewBuilder();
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

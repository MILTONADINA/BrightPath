//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'university_exam_eligibility_restriction_view.g.dart';

/// UniversityExamEligibilityRestrictionView
///
/// Properties:
/// * [id]
/// * [restrictionScope]
/// * [restrictionStatus]
/// * [noticeText]
@BuiltValue()
abstract class UniversityExamEligibilityRestrictionView
    implements
        Built<
          UniversityExamEligibilityRestrictionView,
          UniversityExamEligibilityRestrictionViewBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'restriction_scope')
  String get restrictionScope;

  @BuiltValueField(wireName: r'restriction_status')
  String get restrictionStatus;

  @BuiltValueField(wireName: r'notice_text')
  String get noticeText;

  UniversityExamEligibilityRestrictionView._();

  factory UniversityExamEligibilityRestrictionView([
    void updates(UniversityExamEligibilityRestrictionViewBuilder b),
  ]) = _$UniversityExamEligibilityRestrictionView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UniversityExamEligibilityRestrictionViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UniversityExamEligibilityRestrictionView> get serializer =>
      _$UniversityExamEligibilityRestrictionViewSerializer();
}

class _$UniversityExamEligibilityRestrictionViewSerializer
    implements PrimitiveSerializer<UniversityExamEligibilityRestrictionView> {
  @override
  final Iterable<Type> types = const [
    UniversityExamEligibilityRestrictionView,
    _$UniversityExamEligibilityRestrictionView,
  ];

  @override
  final String wireName = r'UniversityExamEligibilityRestrictionView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UniversityExamEligibilityRestrictionView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'restriction_scope';
    yield serializers.serialize(
      object.restrictionScope,
      specifiedType: const FullType(String),
    );
    yield r'restriction_status';
    yield serializers.serialize(
      object.restrictionStatus,
      specifiedType: const FullType(String),
    );
    yield r'notice_text';
    yield serializers.serialize(
      object.noticeText,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    UniversityExamEligibilityRestrictionView object, {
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
    required UniversityExamEligibilityRestrictionViewBuilder result,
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
        case r'restriction_scope':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.restrictionScope = valueDes;
          break;
        case r'restriction_status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.restrictionStatus = valueDes;
          break;
        case r'notice_text':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.noticeText = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UniversityExamEligibilityRestrictionView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UniversityExamEligibilityRestrictionViewBuilder();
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

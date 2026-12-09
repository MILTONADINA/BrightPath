//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'university_tertiary_lecturer_workload_item_view.g.dart';

/// UniversityTertiaryLecturerWorkloadItemView
///
/// Properties:
/// * [assignmentId]
/// * [offeringId]
/// * [creditHundredths]
/// * [contactHundredths]
/// * [ruleVersion]
@BuiltValue()
abstract class UniversityTertiaryLecturerWorkloadItemView
    implements
        Built<
          UniversityTertiaryLecturerWorkloadItemView,
          UniversityTertiaryLecturerWorkloadItemViewBuilder
        > {
  @BuiltValueField(wireName: r'assignment_id')
  String get assignmentId;

  @BuiltValueField(wireName: r'offering_id')
  String get offeringId;

  @BuiltValueField(wireName: r'credit_hundredths')
  int get creditHundredths;

  @BuiltValueField(wireName: r'contact_hundredths')
  int get contactHundredths;

  @BuiltValueField(wireName: r'rule_version')
  int get ruleVersion;

  UniversityTertiaryLecturerWorkloadItemView._();

  factory UniversityTertiaryLecturerWorkloadItemView([
    void updates(UniversityTertiaryLecturerWorkloadItemViewBuilder b),
  ]) = _$UniversityTertiaryLecturerWorkloadItemView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UniversityTertiaryLecturerWorkloadItemViewBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UniversityTertiaryLecturerWorkloadItemView>
  get serializer => _$UniversityTertiaryLecturerWorkloadItemViewSerializer();
}

class _$UniversityTertiaryLecturerWorkloadItemViewSerializer
    implements PrimitiveSerializer<UniversityTertiaryLecturerWorkloadItemView> {
  @override
  final Iterable<Type> types = const [
    UniversityTertiaryLecturerWorkloadItemView,
    _$UniversityTertiaryLecturerWorkloadItemView,
  ];

  @override
  final String wireName = r'UniversityTertiaryLecturerWorkloadItemView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UniversityTertiaryLecturerWorkloadItemView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'assignment_id';
    yield serializers.serialize(
      object.assignmentId,
      specifiedType: const FullType(String),
    );
    yield r'offering_id';
    yield serializers.serialize(
      object.offeringId,
      specifiedType: const FullType(String),
    );
    yield r'credit_hundredths';
    yield serializers.serialize(
      object.creditHundredths,
      specifiedType: const FullType(int),
    );
    yield r'contact_hundredths';
    yield serializers.serialize(
      object.contactHundredths,
      specifiedType: const FullType(int),
    );
    yield r'rule_version';
    yield serializers.serialize(
      object.ruleVersion,
      specifiedType: const FullType(int),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    UniversityTertiaryLecturerWorkloadItemView object, {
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
    required UniversityTertiaryLecturerWorkloadItemViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'assignment_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.assignmentId = valueDes;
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
        case r'credit_hundredths':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.creditHundredths = valueDes;
          break;
        case r'contact_hundredths':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.contactHundredths = valueDes;
          break;
        case r'rule_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.ruleVersion = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UniversityTertiaryLecturerWorkloadItemView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UniversityTertiaryLecturerWorkloadItemViewBuilder();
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

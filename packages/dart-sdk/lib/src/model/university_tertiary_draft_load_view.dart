//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'university_tertiary_draft_load_view.g.dart';

/// UniversityTertiaryDraftLoadView
///
/// Properties:
/// * [courseCount]
/// * [creditHundredths]
/// * [contactHundredths]
@BuiltValue()
abstract class UniversityTertiaryDraftLoadView
    implements
        Built<
          UniversityTertiaryDraftLoadView,
          UniversityTertiaryDraftLoadViewBuilder
        > {
  @BuiltValueField(wireName: r'course_count')
  int get courseCount;

  @BuiltValueField(wireName: r'credit_hundredths')
  int get creditHundredths;

  @BuiltValueField(wireName: r'contact_hundredths')
  int get contactHundredths;

  UniversityTertiaryDraftLoadView._();

  factory UniversityTertiaryDraftLoadView([
    void updates(UniversityTertiaryDraftLoadViewBuilder b),
  ]) = _$UniversityTertiaryDraftLoadView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UniversityTertiaryDraftLoadViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UniversityTertiaryDraftLoadView> get serializer =>
      _$UniversityTertiaryDraftLoadViewSerializer();
}

class _$UniversityTertiaryDraftLoadViewSerializer
    implements PrimitiveSerializer<UniversityTertiaryDraftLoadView> {
  @override
  final Iterable<Type> types = const [
    UniversityTertiaryDraftLoadView,
    _$UniversityTertiaryDraftLoadView,
  ];

  @override
  final String wireName = r'UniversityTertiaryDraftLoadView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UniversityTertiaryDraftLoadView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'course_count';
    yield serializers.serialize(
      object.courseCount,
      specifiedType: const FullType(int),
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
  }

  @override
  Object serialize(
    Serializers serializers,
    UniversityTertiaryDraftLoadView object, {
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
    required UniversityTertiaryDraftLoadViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'course_count':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(int),
          ) as int;
          result.courseCount = valueDes;
          break;
        case r'credit_hundredths':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(int),
          ) as int;
          result.creditHundredths = valueDes;
          break;
        case r'contact_hundredths':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(int),
          ) as int;
          result.contactHundredths = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UniversityTertiaryDraftLoadView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UniversityTertiaryDraftLoadViewBuilder();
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

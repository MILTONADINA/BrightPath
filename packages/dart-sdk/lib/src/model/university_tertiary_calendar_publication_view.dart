//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'university_tertiary_calendar_publication_view.g.dart';

/// UniversityTertiaryCalendarPublicationView
///
/// Properties:
/// * [calendarPublished]
/// * [resultsPublished]
@BuiltValue()
abstract class UniversityTertiaryCalendarPublicationView
    implements
        Built<
          UniversityTertiaryCalendarPublicationView,
          UniversityTertiaryCalendarPublicationViewBuilder
        > {
  @BuiltValueField(wireName: r'calendarPublished')
  bool get calendarPublished;

  @BuiltValueField(wireName: r'resultsPublished')
  bool get resultsPublished;

  UniversityTertiaryCalendarPublicationView._();

  factory UniversityTertiaryCalendarPublicationView([
    void updates(UniversityTertiaryCalendarPublicationViewBuilder b),
  ]) = _$UniversityTertiaryCalendarPublicationView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UniversityTertiaryCalendarPublicationViewBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UniversityTertiaryCalendarPublicationView> get serializer =>
      _$UniversityTertiaryCalendarPublicationViewSerializer();
}

class _$UniversityTertiaryCalendarPublicationViewSerializer
    implements PrimitiveSerializer<UniversityTertiaryCalendarPublicationView> {
  @override
  final Iterable<Type> types = const [
    UniversityTertiaryCalendarPublicationView,
    _$UniversityTertiaryCalendarPublicationView,
  ];

  @override
  final String wireName = r'UniversityTertiaryCalendarPublicationView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UniversityTertiaryCalendarPublicationView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'calendarPublished';
    yield serializers.serialize(
      object.calendarPublished,
      specifiedType: const FullType(bool),
    );
    yield r'resultsPublished';
    yield serializers.serialize(
      object.resultsPublished,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    UniversityTertiaryCalendarPublicationView object, {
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
    required UniversityTertiaryCalendarPublicationViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'calendarPublished':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.calendarPublished = valueDes;
          break;
        case r'resultsPublished':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.resultsPublished = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UniversityTertiaryCalendarPublicationView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UniversityTertiaryCalendarPublicationViewBuilder();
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

//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'university_tertiary_draft_selection_view.g.dart';

/// UniversityTertiaryDraftSelectionView
///
/// Properties:
/// * [offeringId]
/// * [sectionId]
@BuiltValue()
abstract class UniversityTertiaryDraftSelectionView
    implements
        Built<
          UniversityTertiaryDraftSelectionView,
          UniversityTertiaryDraftSelectionViewBuilder
        > {
  @BuiltValueField(wireName: r'offering_id')
  String get offeringId;

  @BuiltValueField(wireName: r'section_id')
  String? get sectionId;

  UniversityTertiaryDraftSelectionView._();

  factory UniversityTertiaryDraftSelectionView([
    void updates(UniversityTertiaryDraftSelectionViewBuilder b),
  ]) = _$UniversityTertiaryDraftSelectionView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UniversityTertiaryDraftSelectionViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UniversityTertiaryDraftSelectionView> get serializer =>
      _$UniversityTertiaryDraftSelectionViewSerializer();
}

class _$UniversityTertiaryDraftSelectionViewSerializer
    implements PrimitiveSerializer<UniversityTertiaryDraftSelectionView> {
  @override
  final Iterable<Type> types = const [
    UniversityTertiaryDraftSelectionView,
    _$UniversityTertiaryDraftSelectionView,
  ];

  @override
  final String wireName = r'UniversityTertiaryDraftSelectionView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UniversityTertiaryDraftSelectionView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'offering_id';
    yield serializers.serialize(
      object.offeringId,
      specifiedType: const FullType(String),
    );
    if (object.sectionId != null) {
      yield r'section_id';
      yield serializers.serialize(
        object.sectionId,
        specifiedType: const FullType.nullable(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    UniversityTertiaryDraftSelectionView object, {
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
    required UniversityTertiaryDraftSelectionViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'offering_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.offeringId = valueDes;
          break;
        case r'section_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.sectionId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UniversityTertiaryDraftSelectionView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UniversityTertiaryDraftSelectionViewBuilder();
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

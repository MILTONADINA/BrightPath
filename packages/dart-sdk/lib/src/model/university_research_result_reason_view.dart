//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'university_research_result_reason_view.g.dart';

/// UniversityResearchResultReasonView
///
/// Properties:
/// * [text]
/// * [sourceRef]
@BuiltValue()
abstract class UniversityResearchResultReasonView
    implements
        Built<
          UniversityResearchResultReasonView,
          UniversityResearchResultReasonViewBuilder
        > {
  @BuiltValueField(wireName: r'text')
  String get text;

  @BuiltValueField(wireName: r'source_ref')
  String get sourceRef;

  UniversityResearchResultReasonView._();

  factory UniversityResearchResultReasonView([
    void updates(UniversityResearchResultReasonViewBuilder b),
  ]) = _$UniversityResearchResultReasonView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UniversityResearchResultReasonViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UniversityResearchResultReasonView> get serializer =>
      _$UniversityResearchResultReasonViewSerializer();
}

class _$UniversityResearchResultReasonViewSerializer
    implements PrimitiveSerializer<UniversityResearchResultReasonView> {
  @override
  final Iterable<Type> types = const [
    UniversityResearchResultReasonView,
    _$UniversityResearchResultReasonView,
  ];

  @override
  final String wireName = r'UniversityResearchResultReasonView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UniversityResearchResultReasonView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'text';
    yield serializers.serialize(
      object.text,
      specifiedType: const FullType(String),
    );
    yield r'source_ref';
    yield serializers.serialize(
      object.sourceRef,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    UniversityResearchResultReasonView object, {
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
    required UniversityResearchResultReasonViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'text':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.text = valueDes;
          break;
        case r'source_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.sourceRef = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UniversityResearchResultReasonView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UniversityResearchResultReasonViewBuilder();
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

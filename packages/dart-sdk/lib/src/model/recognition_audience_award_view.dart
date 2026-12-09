//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'recognition_audience_award_view.g.dart';

/// RecognitionAudienceAwardView
///
/// Properties:
/// * [awardId]
/// * [definitionId]
/// * [altText]
/// * [versionNo]
/// * [corrected]
/// * [supersedesId]
@BuiltValue()
abstract class RecognitionAudienceAwardView
    implements
        Built<
          RecognitionAudienceAwardView,
          RecognitionAudienceAwardViewBuilder
        > {
  @BuiltValueField(wireName: r'awardId')
  String get awardId;

  @BuiltValueField(wireName: r'definitionId')
  String get definitionId;

  @BuiltValueField(wireName: r'altText')
  String? get altText;

  @BuiltValueField(wireName: r'versionNo')
  int get versionNo;

  @BuiltValueField(wireName: r'corrected')
  bool get corrected;

  @BuiltValueField(wireName: r'supersedesId')
  String? get supersedesId;

  RecognitionAudienceAwardView._();

  factory RecognitionAudienceAwardView([
    void updates(RecognitionAudienceAwardViewBuilder b),
  ]) = _$RecognitionAudienceAwardView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecognitionAudienceAwardViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecognitionAudienceAwardView> get serializer =>
      _$RecognitionAudienceAwardViewSerializer();
}

class _$RecognitionAudienceAwardViewSerializer
    implements PrimitiveSerializer<RecognitionAudienceAwardView> {
  @override
  final Iterable<Type> types = const [
    RecognitionAudienceAwardView,
    _$RecognitionAudienceAwardView,
  ];

  @override
  final String wireName = r'RecognitionAudienceAwardView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecognitionAudienceAwardView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'awardId';
    yield serializers.serialize(
      object.awardId,
      specifiedType: const FullType(String),
    );
    yield r'definitionId';
    yield serializers.serialize(
      object.definitionId,
      specifiedType: const FullType(String),
    );
    yield r'altText';
    yield object.altText == null
        ? null
        : serializers.serialize(
            object.altText,
            specifiedType: const FullType.nullable(String),
          );
    yield r'versionNo';
    yield serializers.serialize(
      object.versionNo,
      specifiedType: const FullType(int),
    );
    yield r'corrected';
    yield serializers.serialize(
      object.corrected,
      specifiedType: const FullType(bool),
    );
    yield r'supersedesId';
    yield object.supersedesId == null
        ? null
        : serializers.serialize(
            object.supersedesId,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    RecognitionAudienceAwardView object, {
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
    required RecognitionAudienceAwardViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'awardId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.awardId = valueDes;
          break;
        case r'definitionId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.definitionId = valueDes;
          break;
        case r'altText':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.altText = valueDes;
          break;
        case r'versionNo':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.versionNo = valueDes;
          break;
        case r'corrected':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.corrected = valueDes;
          break;
        case r'supersedesId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.supersedesId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecognitionAudienceAwardView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecognitionAudienceAwardViewBuilder();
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

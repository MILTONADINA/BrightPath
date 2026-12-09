//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_inquiry_offering_view.g.dart';

/// TertiaryInquiryOfferingView
///
/// Properties:
/// * [id]
/// * [programmeRef]
/// * [title]
/// * [publishedFrom]
/// * [publishedTo]
@BuiltValue()
abstract class TertiaryInquiryOfferingView
    implements
        Built<TertiaryInquiryOfferingView, TertiaryInquiryOfferingViewBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'programme_ref')
  String get programmeRef;

  @BuiltValueField(wireName: r'title')
  String get title;

  @BuiltValueField(wireName: r'published_from')
  DateTime get publishedFrom;

  @BuiltValueField(wireName: r'published_to')
  DateTime? get publishedTo;

  TertiaryInquiryOfferingView._();

  factory TertiaryInquiryOfferingView([
    void updates(TertiaryInquiryOfferingViewBuilder b),
  ]) = _$TertiaryInquiryOfferingView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryInquiryOfferingViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryInquiryOfferingView> get serializer =>
      _$TertiaryInquiryOfferingViewSerializer();
}

class _$TertiaryInquiryOfferingViewSerializer
    implements PrimitiveSerializer<TertiaryInquiryOfferingView> {
  @override
  final Iterable<Type> types = const [
    TertiaryInquiryOfferingView,
    _$TertiaryInquiryOfferingView,
  ];

  @override
  final String wireName = r'TertiaryInquiryOfferingView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryInquiryOfferingView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'programme_ref';
    yield serializers.serialize(
      object.programmeRef,
      specifiedType: const FullType(String),
    );
    yield r'title';
    yield serializers.serialize(
      object.title,
      specifiedType: const FullType(String),
    );
    yield r'published_from';
    yield serializers.serialize(
      object.publishedFrom,
      specifiedType: const FullType(DateTime),
    );
    yield r'published_to';
    yield object.publishedTo == null
        ? null
        : serializers.serialize(
            object.publishedTo,
            specifiedType: const FullType.nullable(DateTime),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryInquiryOfferingView object, {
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
    required TertiaryInquiryOfferingViewBuilder result,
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
        case r'programme_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.programmeRef = valueDes;
          break;
        case r'title':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.title = valueDes;
          break;
        case r'published_from':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.publishedFrom = valueDes;
          break;
        case r'published_to':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.publishedTo = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TertiaryInquiryOfferingView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryInquiryOfferingViewBuilder();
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

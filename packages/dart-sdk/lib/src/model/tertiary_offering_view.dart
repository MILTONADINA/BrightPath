//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_offering_view.g.dart';

/// TertiaryOfferingView
///
/// Properties:
/// * [id]
/// * [programmeRef]
/// * [title]
/// * [publishedFrom]
/// * [publishedTo]
/// * [audience]
/// * [status]
/// * [replayed]
@BuiltValue()
abstract class TertiaryOfferingView
    implements Built<TertiaryOfferingView, TertiaryOfferingViewBuilder> {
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

  @BuiltValueField(wireName: r'audience')
  String get audience;

  @BuiltValueField(wireName: r'status')
  TertiaryOfferingViewStatusEnum get status;
  // enum statusEnum {  published,  withdrawn,  };

  @BuiltValueField(wireName: r'replayed')
  bool get replayed;

  TertiaryOfferingView._();

  factory TertiaryOfferingView([void updates(TertiaryOfferingViewBuilder b)]) =
      _$TertiaryOfferingView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryOfferingViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryOfferingView> get serializer =>
      _$TertiaryOfferingViewSerializer();
}

class _$TertiaryOfferingViewSerializer
    implements PrimitiveSerializer<TertiaryOfferingView> {
  @override
  final Iterable<Type> types = const [
    TertiaryOfferingView,
    _$TertiaryOfferingView,
  ];

  @override
  final String wireName = r'TertiaryOfferingView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryOfferingView object, {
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
    yield r'audience';
    yield serializers.serialize(
      object.audience,
      specifiedType: const FullType(String),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(TertiaryOfferingViewStatusEnum),
    );
    yield r'replayed';
    yield serializers.serialize(
      object.replayed,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryOfferingView object, {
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
    required TertiaryOfferingViewBuilder result,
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
        case r'audience':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.audience = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TertiaryOfferingViewStatusEnum,
                    ),
                  )
                  as TertiaryOfferingViewStatusEnum;
          result.status = valueDes;
          break;
        case r'replayed':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.replayed = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TertiaryOfferingView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryOfferingViewBuilder();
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

class TertiaryOfferingViewStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'published')
  static const TertiaryOfferingViewStatusEnum published =
      _$tertiaryOfferingViewStatusEnum_published;
  @BuiltValueEnumConst(wireName: r'withdrawn')
  static const TertiaryOfferingViewStatusEnum withdrawn =
      _$tertiaryOfferingViewStatusEnum_withdrawn;

  static Serializer<TertiaryOfferingViewStatusEnum> get serializer =>
      _$tertiaryOfferingViewStatusEnumSerializer;

  const TertiaryOfferingViewStatusEnum._(String name) : super(name);

  static BuiltSet<TertiaryOfferingViewStatusEnum> get values =>
      _$tertiaryOfferingViewStatusEnumValues;
  static TertiaryOfferingViewStatusEnum valueOf(String name) =>
      _$tertiaryOfferingViewStatusEnumValueOf(name);
}

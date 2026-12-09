//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'university_tertiary_catalogue_publication_view.g.dart';

/// UniversityTertiaryCataloguePublicationView
///
/// Properties:
/// * [status]
/// * [organizationId]
/// * [publicationVersion]
/// * [itemCount]
@BuiltValue()
abstract class UniversityTertiaryCataloguePublicationView
    implements
        Built<
          UniversityTertiaryCataloguePublicationView,
          UniversityTertiaryCataloguePublicationViewBuilder
        > {
  @BuiltValueField(wireName: r'status')
  UniversityTertiaryCataloguePublicationViewStatusEnum get status;
  // enum statusEnum {  published,  replayed,  };

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'publication_version')
  int get publicationVersion;

  @BuiltValueField(wireName: r'item_count')
  int get itemCount;

  UniversityTertiaryCataloguePublicationView._();

  factory UniversityTertiaryCataloguePublicationView([
    void updates(UniversityTertiaryCataloguePublicationViewBuilder b),
  ]) = _$UniversityTertiaryCataloguePublicationView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UniversityTertiaryCataloguePublicationViewBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UniversityTertiaryCataloguePublicationView>
  get serializer => _$UniversityTertiaryCataloguePublicationViewSerializer();
}

class _$UniversityTertiaryCataloguePublicationViewSerializer
    implements PrimitiveSerializer<UniversityTertiaryCataloguePublicationView> {
  @override
  final Iterable<Type> types = const [
    UniversityTertiaryCataloguePublicationView,
    _$UniversityTertiaryCataloguePublicationView,
  ];

  @override
  final String wireName = r'UniversityTertiaryCataloguePublicationView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UniversityTertiaryCataloguePublicationView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(
        UniversityTertiaryCataloguePublicationViewStatusEnum,
      ),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'publication_version';
    yield serializers.serialize(
      object.publicationVersion,
      specifiedType: const FullType(int),
    );
    yield r'item_count';
    yield serializers.serialize(
      object.itemCount,
      specifiedType: const FullType(int),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    UniversityTertiaryCataloguePublicationView object, {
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
    required UniversityTertiaryCataloguePublicationViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      UniversityTertiaryCataloguePublicationViewStatusEnum,
                    ),
                  )
                  as UniversityTertiaryCataloguePublicationViewStatusEnum;
          result.status = valueDes;
          break;
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'publication_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.publicationVersion = valueDes;
          break;
        case r'item_count':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.itemCount = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UniversityTertiaryCataloguePublicationView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UniversityTertiaryCataloguePublicationViewBuilder();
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

class UniversityTertiaryCataloguePublicationViewStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'published')
  static const UniversityTertiaryCataloguePublicationViewStatusEnum published =
      _$universityTertiaryCataloguePublicationViewStatusEnum_published;
  @BuiltValueEnumConst(wireName: r'replayed')
  static const UniversityTertiaryCataloguePublicationViewStatusEnum replayed =
      _$universityTertiaryCataloguePublicationViewStatusEnum_replayed;

  static Serializer<UniversityTertiaryCataloguePublicationViewStatusEnum>
  get serializer =>
      _$universityTertiaryCataloguePublicationViewStatusEnumSerializer;

  const UniversityTertiaryCataloguePublicationViewStatusEnum._(String name)
    : super(name);

  static BuiltSet<UniversityTertiaryCataloguePublicationViewStatusEnum>
  get values => _$universityTertiaryCataloguePublicationViewStatusEnumValues;
  static UniversityTertiaryCataloguePublicationViewStatusEnum valueOf(
    String name,
  ) => _$universityTertiaryCataloguePublicationViewStatusEnumValueOf(name);
}

//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'university_tertiary_offering_publication_view.g.dart';

/// UniversityTertiaryOfferingPublicationView
///
/// Properties:
/// * [status]
/// * [offeringId]
/// * [organizationId]
/// * [effectiveCapacity]
/// * [lecturerCount]
@BuiltValue()
abstract class UniversityTertiaryOfferingPublicationView
    implements
        Built<
          UniversityTertiaryOfferingPublicationView,
          UniversityTertiaryOfferingPublicationViewBuilder
        > {
  @BuiltValueField(wireName: r'status')
  UniversityTertiaryOfferingPublicationViewStatusEnum get status;
  // enum statusEnum {  published,  replayed,  };

  @BuiltValueField(wireName: r'offering_id')
  String get offeringId;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'effective_capacity')
  int get effectiveCapacity;

  @BuiltValueField(wireName: r'lecturer_count')
  int get lecturerCount;

  UniversityTertiaryOfferingPublicationView._();

  factory UniversityTertiaryOfferingPublicationView([
    void updates(UniversityTertiaryOfferingPublicationViewBuilder b),
  ]) = _$UniversityTertiaryOfferingPublicationView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UniversityTertiaryOfferingPublicationViewBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UniversityTertiaryOfferingPublicationView> get serializer =>
      _$UniversityTertiaryOfferingPublicationViewSerializer();
}

class _$UniversityTertiaryOfferingPublicationViewSerializer
    implements PrimitiveSerializer<UniversityTertiaryOfferingPublicationView> {
  @override
  final Iterable<Type> types = const [
    UniversityTertiaryOfferingPublicationView,
    _$UniversityTertiaryOfferingPublicationView,
  ];

  @override
  final String wireName = r'UniversityTertiaryOfferingPublicationView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UniversityTertiaryOfferingPublicationView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(
        UniversityTertiaryOfferingPublicationViewStatusEnum,
      ),
    );
    yield r'offering_id';
    yield serializers.serialize(
      object.offeringId,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'effective_capacity';
    yield serializers.serialize(
      object.effectiveCapacity,
      specifiedType: const FullType(int),
    );
    yield r'lecturer_count';
    yield serializers.serialize(
      object.lecturerCount,
      specifiedType: const FullType(int),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    UniversityTertiaryOfferingPublicationView object, {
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
    required UniversityTertiaryOfferingPublicationViewBuilder result,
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
                      UniversityTertiaryOfferingPublicationViewStatusEnum,
                    ),
                  )
                  as UniversityTertiaryOfferingPublicationViewStatusEnum;
          result.status = valueDes;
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
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'effective_capacity':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.effectiveCapacity = valueDes;
          break;
        case r'lecturer_count':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.lecturerCount = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UniversityTertiaryOfferingPublicationView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UniversityTertiaryOfferingPublicationViewBuilder();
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

class UniversityTertiaryOfferingPublicationViewStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'published')
  static const UniversityTertiaryOfferingPublicationViewStatusEnum published =
      _$universityTertiaryOfferingPublicationViewStatusEnum_published;
  @BuiltValueEnumConst(wireName: r'replayed')
  static const UniversityTertiaryOfferingPublicationViewStatusEnum replayed =
      _$universityTertiaryOfferingPublicationViewStatusEnum_replayed;

  static Serializer<UniversityTertiaryOfferingPublicationViewStatusEnum>
  get serializer =>
      _$universityTertiaryOfferingPublicationViewStatusEnumSerializer;

  const UniversityTertiaryOfferingPublicationViewStatusEnum._(String name)
    : super(name);

  static BuiltSet<UniversityTertiaryOfferingPublicationViewStatusEnum>
  get values => _$universityTertiaryOfferingPublicationViewStatusEnumValues;
  static UniversityTertiaryOfferingPublicationViewStatusEnum valueOf(
    String name,
  ) => _$universityTertiaryOfferingPublicationViewStatusEnumValueOf(name);
}

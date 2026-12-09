//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'university_tertiary_offering_browse_row_view.g.dart';

/// UniversityTertiaryOfferingBrowseRowView
///
/// Properties:
/// * [offeringId]
/// * [category]
/// * [capacity]
/// * [eligibility]
@BuiltValue()
abstract class UniversityTertiaryOfferingBrowseRowView
    implements
        Built<
          UniversityTertiaryOfferingBrowseRowView,
          UniversityTertiaryOfferingBrowseRowViewBuilder
        > {
  @BuiltValueField(wireName: r'offering_id')
  String get offeringId;

  @BuiltValueField(wireName: r'category')
  String get category;

  @BuiltValueField(wireName: r'capacity')
  UniversityTertiaryOfferingBrowseRowViewCapacityEnum get capacity;
  // enum capacityEnum {  available,  full,  };

  @BuiltValueField(wireName: r'eligibility')
  UniversityTertiaryOfferingBrowseRowViewEligibilityEnum get eligibility;
  // enum eligibilityEnum {  advisory,  };

  UniversityTertiaryOfferingBrowseRowView._();

  factory UniversityTertiaryOfferingBrowseRowView([
    void updates(UniversityTertiaryOfferingBrowseRowViewBuilder b),
  ]) = _$UniversityTertiaryOfferingBrowseRowView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UniversityTertiaryOfferingBrowseRowViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UniversityTertiaryOfferingBrowseRowView> get serializer =>
      _$UniversityTertiaryOfferingBrowseRowViewSerializer();
}

class _$UniversityTertiaryOfferingBrowseRowViewSerializer
    implements PrimitiveSerializer<UniversityTertiaryOfferingBrowseRowView> {
  @override
  final Iterable<Type> types = const [
    UniversityTertiaryOfferingBrowseRowView,
    _$UniversityTertiaryOfferingBrowseRowView,
  ];

  @override
  final String wireName = r'UniversityTertiaryOfferingBrowseRowView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UniversityTertiaryOfferingBrowseRowView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'offering_id';
    yield serializers.serialize(
      object.offeringId,
      specifiedType: const FullType(String),
    );
    yield r'category';
    yield serializers.serialize(
      object.category,
      specifiedType: const FullType(String),
    );
    yield r'capacity';
    yield serializers.serialize(
      object.capacity,
      specifiedType: const FullType(
        UniversityTertiaryOfferingBrowseRowViewCapacityEnum,
      ),
    );
    yield r'eligibility';
    yield serializers.serialize(
      object.eligibility,
      specifiedType: const FullType(
        UniversityTertiaryOfferingBrowseRowViewEligibilityEnum,
      ),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    UniversityTertiaryOfferingBrowseRowView object, {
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
    required UniversityTertiaryOfferingBrowseRowViewBuilder result,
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
        case r'category':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.category = valueDes;
          break;
        case r'capacity':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      UniversityTertiaryOfferingBrowseRowViewCapacityEnum,
                    ),
                  )
                  as UniversityTertiaryOfferingBrowseRowViewCapacityEnum;
          result.capacity = valueDes;
          break;
        case r'eligibility':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      UniversityTertiaryOfferingBrowseRowViewEligibilityEnum,
                    ),
                  )
                  as UniversityTertiaryOfferingBrowseRowViewEligibilityEnum;
          result.eligibility = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UniversityTertiaryOfferingBrowseRowView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UniversityTertiaryOfferingBrowseRowViewBuilder();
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

class UniversityTertiaryOfferingBrowseRowViewCapacityEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'available')
  static const UniversityTertiaryOfferingBrowseRowViewCapacityEnum available =
      _$universityTertiaryOfferingBrowseRowViewCapacityEnum_available;
  @BuiltValueEnumConst(wireName: r'full')
  static const UniversityTertiaryOfferingBrowseRowViewCapacityEnum full =
      _$universityTertiaryOfferingBrowseRowViewCapacityEnum_full;

  static Serializer<UniversityTertiaryOfferingBrowseRowViewCapacityEnum>
  get serializer =>
      _$universityTertiaryOfferingBrowseRowViewCapacityEnumSerializer;

  const UniversityTertiaryOfferingBrowseRowViewCapacityEnum._(String name)
    : super(name);

  static BuiltSet<UniversityTertiaryOfferingBrowseRowViewCapacityEnum>
  get values => _$universityTertiaryOfferingBrowseRowViewCapacityEnumValues;
  static UniversityTertiaryOfferingBrowseRowViewCapacityEnum valueOf(
    String name,
  ) => _$universityTertiaryOfferingBrowseRowViewCapacityEnumValueOf(name);
}

class UniversityTertiaryOfferingBrowseRowViewEligibilityEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'advisory')
  static const UniversityTertiaryOfferingBrowseRowViewEligibilityEnum advisory =
      _$universityTertiaryOfferingBrowseRowViewEligibilityEnum_advisory;

  static Serializer<UniversityTertiaryOfferingBrowseRowViewEligibilityEnum>
  get serializer =>
      _$universityTertiaryOfferingBrowseRowViewEligibilityEnumSerializer;

  const UniversityTertiaryOfferingBrowseRowViewEligibilityEnum._(String name)
    : super(name);

  static BuiltSet<UniversityTertiaryOfferingBrowseRowViewEligibilityEnum>
  get values => _$universityTertiaryOfferingBrowseRowViewEligibilityEnumValues;
  static UniversityTertiaryOfferingBrowseRowViewEligibilityEnum valueOf(
    String name,
  ) => _$universityTertiaryOfferingBrowseRowViewEligibilityEnumValueOf(name);
}

//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/offering_capacity_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'publish_offering_dto.g.dart';

/// PublishOfferingDto
///
/// Properties:
/// * [intentId] - Idempotency key for this publication
/// * [organizationId] - Leaf school of the offering
/// * [offeringId] - Existing offering to publish
/// * [cataloguePublicationVersion] - Catalogue publication version read
/// * [programmeKey]
/// * [programmeVersion] - Programme version read
/// * [periodKey]
/// * [periodVersion] - Academic period version read
/// * [deliveryProvider] - Admitted delivery provider code
/// * [category] - Policy-selected browse category; no category is assumed
/// * [capacity]
/// * [lecturerIds] - Assigned lecturers (staff ids); empty when the coordinator assigns none
/// * [slotStartsAt] - Published meeting slot start; both slot bounds or neither. Absent means the timetable is unknown, never assumed free
/// * [slotEndsAt]
@BuiltValue()
abstract class PublishOfferingDto
    implements Built<PublishOfferingDto, PublishOfferingDtoBuilder> {
  /// Idempotency key for this publication
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Leaf school of the offering
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// Existing offering to publish
  @BuiltValueField(wireName: r'offering_id')
  String get offeringId;

  /// Catalogue publication version read
  @BuiltValueField(wireName: r'catalogue_publication_version')
  num get cataloguePublicationVersion;

  @BuiltValueField(wireName: r'programme_key')
  String get programmeKey;

  /// Programme version read
  @BuiltValueField(wireName: r'programme_version')
  num get programmeVersion;

  @BuiltValueField(wireName: r'period_key')
  String get periodKey;

  /// Academic period version read
  @BuiltValueField(wireName: r'period_version')
  num get periodVersion;

  /// Admitted delivery provider code
  @BuiltValueField(wireName: r'delivery_provider')
  String get deliveryProvider;

  /// Policy-selected browse category; no category is assumed
  @BuiltValueField(wireName: r'category')
  String get category;

  @BuiltValueField(wireName: r'capacity')
  OfferingCapacityDto get capacity;

  /// Assigned lecturers (staff ids); empty when the coordinator assigns none
  @BuiltValueField(wireName: r'lecturer_ids')
  BuiltList<String> get lecturerIds;

  /// Published meeting slot start; both slot bounds or neither. Absent means the timetable is unknown, never assumed free
  @BuiltValueField(wireName: r'slot_starts_at')
  DateTime? get slotStartsAt;

  @BuiltValueField(wireName: r'slot_ends_at')
  DateTime? get slotEndsAt;

  PublishOfferingDto._();

  factory PublishOfferingDto([void updates(PublishOfferingDtoBuilder b)]) =
      _$PublishOfferingDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PublishOfferingDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PublishOfferingDto> get serializer =>
      _$PublishOfferingDtoSerializer();
}

class _$PublishOfferingDtoSerializer
    implements PrimitiveSerializer<PublishOfferingDto> {
  @override
  final Iterable<Type> types = const [PublishOfferingDto, _$PublishOfferingDto];

  @override
  final String wireName = r'PublishOfferingDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PublishOfferingDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'offering_id';
    yield serializers.serialize(
      object.offeringId,
      specifiedType: const FullType(String),
    );
    yield r'catalogue_publication_version';
    yield serializers.serialize(
      object.cataloguePublicationVersion,
      specifiedType: const FullType(num),
    );
    yield r'programme_key';
    yield serializers.serialize(
      object.programmeKey,
      specifiedType: const FullType(String),
    );
    yield r'programme_version';
    yield serializers.serialize(
      object.programmeVersion,
      specifiedType: const FullType(num),
    );
    yield r'period_key';
    yield serializers.serialize(
      object.periodKey,
      specifiedType: const FullType(String),
    );
    yield r'period_version';
    yield serializers.serialize(
      object.periodVersion,
      specifiedType: const FullType(num),
    );
    yield r'delivery_provider';
    yield serializers.serialize(
      object.deliveryProvider,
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
      specifiedType: const FullType(OfferingCapacityDto),
    );
    yield r'lecturer_ids';
    yield serializers.serialize(
      object.lecturerIds,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    if (object.slotStartsAt != null) {
      yield r'slot_starts_at';
      yield serializers.serialize(
        object.slotStartsAt,
        specifiedType: const FullType(DateTime),
      );
    }
    if (object.slotEndsAt != null) {
      yield r'slot_ends_at';
      yield serializers.serialize(
        object.slotEndsAt,
        specifiedType: const FullType(DateTime),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    PublishOfferingDto object, {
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
    required PublishOfferingDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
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
        case r'offering_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.offeringId = valueDes;
          break;
        case r'catalogue_publication_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.cataloguePublicationVersion = valueDes;
          break;
        case r'programme_key':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.programmeKey = valueDes;
          break;
        case r'programme_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.programmeVersion = valueDes;
          break;
        case r'period_key':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.periodKey = valueDes;
          break;
        case r'period_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.periodVersion = valueDes;
          break;
        case r'delivery_provider':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.deliveryProvider = valueDes;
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
                    specifiedType: const FullType(OfferingCapacityDto),
                  )
                  as OfferingCapacityDto;
          result.capacity.replace(valueDes);
          break;
        case r'lecturer_ids':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.lecturerIds.replace(valueDes);
          break;
        case r'slot_starts_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.slotStartsAt = valueDes;
          break;
        case r'slot_ends_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.slotEndsAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PublishOfferingDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PublishOfferingDtoBuilder();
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

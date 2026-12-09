//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'university_tertiary_waitlist_offer_view.g.dart';

/// UniversityTertiaryWaitlistOfferView
///
/// Properties:
/// * [status]
/// * [offeringId]
/// * [releaseId]
/// * [studentId] - Absent when no position received the seat
/// * [expiresAt]
/// * [remainingPositions]
/// * [enrolled]
@BuiltValue()
abstract class UniversityTertiaryWaitlistOfferView
    implements
        Built<
          UniversityTertiaryWaitlistOfferView,
          UniversityTertiaryWaitlistOfferViewBuilder
        > {
  @BuiltValueField(wireName: r'status')
  UniversityTertiaryWaitlistOfferViewStatusEnum get status;
  // enum statusEnum {  offered,  notification_pending,  replayed,  none,  };

  @BuiltValueField(wireName: r'offering_id')
  String get offeringId;

  @BuiltValueField(wireName: r'release_id')
  String get releaseId;

  /// Absent when no position received the seat
  @BuiltValueField(wireName: r'student_id')
  String? get studentId;

  @BuiltValueField(wireName: r'expires_at')
  DateTime? get expiresAt;

  @BuiltValueField(wireName: r'remaining_positions')
  int get remainingPositions;

  @BuiltValueField(wireName: r'enrolled')
  bool get enrolled;

  UniversityTertiaryWaitlistOfferView._();

  factory UniversityTertiaryWaitlistOfferView([
    void updates(UniversityTertiaryWaitlistOfferViewBuilder b),
  ]) = _$UniversityTertiaryWaitlistOfferView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UniversityTertiaryWaitlistOfferViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UniversityTertiaryWaitlistOfferView> get serializer =>
      _$UniversityTertiaryWaitlistOfferViewSerializer();
}

class _$UniversityTertiaryWaitlistOfferViewSerializer
    implements PrimitiveSerializer<UniversityTertiaryWaitlistOfferView> {
  @override
  final Iterable<Type> types = const [
    UniversityTertiaryWaitlistOfferView,
    _$UniversityTertiaryWaitlistOfferView,
  ];

  @override
  final String wireName = r'UniversityTertiaryWaitlistOfferView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UniversityTertiaryWaitlistOfferView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(
        UniversityTertiaryWaitlistOfferViewStatusEnum,
      ),
    );
    yield r'offering_id';
    yield serializers.serialize(
      object.offeringId,
      specifiedType: const FullType(String),
    );
    yield r'release_id';
    yield serializers.serialize(
      object.releaseId,
      specifiedType: const FullType(String),
    );
    if (object.studentId != null) {
      yield r'student_id';
      yield serializers.serialize(
        object.studentId,
        specifiedType: const FullType(String),
      );
    }
    if (object.expiresAt != null) {
      yield r'expires_at';
      yield serializers.serialize(
        object.expiresAt,
        specifiedType: const FullType(DateTime),
      );
    }
    yield r'remaining_positions';
    yield serializers.serialize(
      object.remainingPositions,
      specifiedType: const FullType(int),
    );
    yield r'enrolled';
    yield serializers.serialize(
      object.enrolled,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    UniversityTertiaryWaitlistOfferView object, {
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
    required UniversityTertiaryWaitlistOfferViewBuilder result,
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
                      UniversityTertiaryWaitlistOfferViewStatusEnum,
                    ),
                  )
                  as UniversityTertiaryWaitlistOfferViewStatusEnum;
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
        case r'release_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.releaseId = valueDes;
          break;
        case r'student_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.studentId = valueDes;
          break;
        case r'expires_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.expiresAt = valueDes;
          break;
        case r'remaining_positions':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.remainingPositions = valueDes;
          break;
        case r'enrolled':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.enrolled = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UniversityTertiaryWaitlistOfferView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UniversityTertiaryWaitlistOfferViewBuilder();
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

class UniversityTertiaryWaitlistOfferViewStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'offered')
  static const UniversityTertiaryWaitlistOfferViewStatusEnum offered =
      _$universityTertiaryWaitlistOfferViewStatusEnum_offered;
  @BuiltValueEnumConst(wireName: r'notification_pending')
  static const UniversityTertiaryWaitlistOfferViewStatusEnum
  notificationPending =
      _$universityTertiaryWaitlistOfferViewStatusEnum_notificationPending;
  @BuiltValueEnumConst(wireName: r'replayed')
  static const UniversityTertiaryWaitlistOfferViewStatusEnum replayed =
      _$universityTertiaryWaitlistOfferViewStatusEnum_replayed;
  @BuiltValueEnumConst(wireName: r'none')
  static const UniversityTertiaryWaitlistOfferViewStatusEnum none =
      _$universityTertiaryWaitlistOfferViewStatusEnum_none;

  static Serializer<UniversityTertiaryWaitlistOfferViewStatusEnum>
  get serializer => _$universityTertiaryWaitlistOfferViewStatusEnumSerializer;

  const UniversityTertiaryWaitlistOfferViewStatusEnum._(String name)
    : super(name);

  static BuiltSet<UniversityTertiaryWaitlistOfferViewStatusEnum> get values =>
      _$universityTertiaryWaitlistOfferViewStatusEnumValues;
  static UniversityTertiaryWaitlistOfferViewStatusEnum valueOf(String name) =>
      _$universityTertiaryWaitlistOfferViewStatusEnumValueOf(name);
}

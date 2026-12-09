//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_mentorship_offer_dto.g.dart';

/// AlumniMentorshipOfferDto
///
/// Properties:
/// * [intentId]
/// * [expertise]
/// * [programme]
/// * [industry]
/// * [availability] - Stated availability, e.g. \"one hour a month\"
@BuiltValue()
abstract class AlumniMentorshipOfferDto
    implements
        Built<AlumniMentorshipOfferDto, AlumniMentorshipOfferDtoBuilder> {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'expertise')
  String get expertise;

  @BuiltValueField(wireName: r'programme')
  String? get programme;

  @BuiltValueField(wireName: r'industry')
  String? get industry;

  /// Stated availability, e.g. \"one hour a month\"
  @BuiltValueField(wireName: r'availability')
  String get availability;

  AlumniMentorshipOfferDto._();

  factory AlumniMentorshipOfferDto([
    void updates(AlumniMentorshipOfferDtoBuilder b),
  ]) = _$AlumniMentorshipOfferDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniMentorshipOfferDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniMentorshipOfferDto> get serializer =>
      _$AlumniMentorshipOfferDtoSerializer();
}

class _$AlumniMentorshipOfferDtoSerializer
    implements PrimitiveSerializer<AlumniMentorshipOfferDto> {
  @override
  final Iterable<Type> types = const [
    AlumniMentorshipOfferDto,
    _$AlumniMentorshipOfferDto,
  ];

  @override
  final String wireName = r'AlumniMentorshipOfferDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniMentorshipOfferDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'expertise';
    yield serializers.serialize(
      object.expertise,
      specifiedType: const FullType(String),
    );
    if (object.programme != null) {
      yield r'programme';
      yield serializers.serialize(
        object.programme,
        specifiedType: const FullType(String),
      );
    }
    if (object.industry != null) {
      yield r'industry';
      yield serializers.serialize(
        object.industry,
        specifiedType: const FullType(String),
      );
    }
    yield r'availability';
    yield serializers.serialize(
      object.availability,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniMentorshipOfferDto object, {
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
    required AlumniMentorshipOfferDtoBuilder result,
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
        case r'expertise':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.expertise = valueDes;
          break;
        case r'programme':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.programme = valueDes;
          break;
        case r'industry':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.industry = valueDes;
          break;
        case r'availability':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.availability = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniMentorshipOfferDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniMentorshipOfferDtoBuilder();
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

//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/lms_assignment_journey_delivery_view_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_assignment_journey_delivery_page_dto.g.dart';

/// LmsAssignmentJourneyDeliveryPageDto
///
/// Properties:
/// * [data]
/// * [nextCursor]
@BuiltValue()
abstract class LmsAssignmentJourneyDeliveryPageDto
    implements
        Built<
          LmsAssignmentJourneyDeliveryPageDto,
          LmsAssignmentJourneyDeliveryPageDtoBuilder
        > {
  @BuiltValueField(wireName: r'data')
  BuiltList<LmsAssignmentJourneyDeliveryViewDto> get data;

  @BuiltValueField(wireName: r'nextCursor')
  String? get nextCursor;

  LmsAssignmentJourneyDeliveryPageDto._();

  factory LmsAssignmentJourneyDeliveryPageDto([
    void updates(LmsAssignmentJourneyDeliveryPageDtoBuilder b),
  ]) = _$LmsAssignmentJourneyDeliveryPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsAssignmentJourneyDeliveryPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsAssignmentJourneyDeliveryPageDto> get serializer =>
      _$LmsAssignmentJourneyDeliveryPageDtoSerializer();
}

class _$LmsAssignmentJourneyDeliveryPageDtoSerializer
    implements PrimitiveSerializer<LmsAssignmentJourneyDeliveryPageDto> {
  @override
  final Iterable<Type> types = const [
    LmsAssignmentJourneyDeliveryPageDto,
    _$LmsAssignmentJourneyDeliveryPageDto,
  ];

  @override
  final String wireName = r'LmsAssignmentJourneyDeliveryPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsAssignmentJourneyDeliveryPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(LmsAssignmentJourneyDeliveryViewDto),
      ]),
    );
    yield r'nextCursor';
    yield object.nextCursor == null
        ? null
        : serializers.serialize(
            object.nextCursor,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsAssignmentJourneyDeliveryPageDto object, {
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
    required LmsAssignmentJourneyDeliveryPageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'data':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(LmsAssignmentJourneyDeliveryViewDto),
                    ]),
                  )
                  as BuiltList<LmsAssignmentJourneyDeliveryViewDto>;
          result.data.replace(valueDes);
          break;
        case r'nextCursor':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.nextCursor = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsAssignmentJourneyDeliveryPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsAssignmentJourneyDeliveryPageDtoBuilder();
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

//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'route_employment_complaint_dto.g.dart';

/// RouteEmploymentComplaintDto
///
/// Properties:
/// * [intentId] - Client-generated intent id; a replay returns the same routing
/// * [reviewerStaffId] - Staff member of the same school who reviews the case. Must not be the complainant.
@BuiltValue()
abstract class RouteEmploymentComplaintDto
    implements
        Built<RouteEmploymentComplaintDto, RouteEmploymentComplaintDtoBuilder> {
  /// Client-generated intent id; a replay returns the same routing
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Staff member of the same school who reviews the case. Must not be the complainant.
  @BuiltValueField(wireName: r'reviewer_staff_id')
  String get reviewerStaffId;

  RouteEmploymentComplaintDto._();

  factory RouteEmploymentComplaintDto([
    void updates(RouteEmploymentComplaintDtoBuilder b),
  ]) = _$RouteEmploymentComplaintDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RouteEmploymentComplaintDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RouteEmploymentComplaintDto> get serializer =>
      _$RouteEmploymentComplaintDtoSerializer();
}

class _$RouteEmploymentComplaintDtoSerializer
    implements PrimitiveSerializer<RouteEmploymentComplaintDto> {
  @override
  final Iterable<Type> types = const [
    RouteEmploymentComplaintDto,
    _$RouteEmploymentComplaintDto,
  ];

  @override
  final String wireName = r'RouteEmploymentComplaintDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RouteEmploymentComplaintDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'reviewer_staff_id';
    yield serializers.serialize(
      object.reviewerStaffId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RouteEmploymentComplaintDto object, {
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
    required RouteEmploymentComplaintDtoBuilder result,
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
        case r'reviewer_staff_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reviewerStaffId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RouteEmploymentComplaintDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RouteEmploymentComplaintDtoBuilder();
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

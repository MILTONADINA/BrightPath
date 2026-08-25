//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'follow_up_dto.g.dart';

/// FollowUpDto
///
/// Properties:
/// * [followUpDate] - Follow-up date (YYYY-MM-DD or ISO).
@BuiltValue()
abstract class FollowUpDto implements Built<FollowUpDto, FollowUpDtoBuilder> {
  /// Follow-up date (YYYY-MM-DD or ISO).
  @BuiltValueField(wireName: r'followUpDate')
  String get followUpDate;

  FollowUpDto._();

  factory FollowUpDto([void updates(FollowUpDtoBuilder b)]) = _$FollowUpDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(FollowUpDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FollowUpDto> get serializer => _$FollowUpDtoSerializer();
}

class _$FollowUpDtoSerializer implements PrimitiveSerializer<FollowUpDto> {
  @override
  final Iterable<Type> types = const [FollowUpDto, _$FollowUpDto];

  @override
  final String wireName = r'FollowUpDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FollowUpDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'followUpDate';
    yield serializers.serialize(
      object.followUpDate,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    FollowUpDto object, {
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
    required FollowUpDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'followUpDate':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.followUpDate = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  FollowUpDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FollowUpDtoBuilder();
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

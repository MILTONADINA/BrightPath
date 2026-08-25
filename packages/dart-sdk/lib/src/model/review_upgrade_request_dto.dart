//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'review_upgrade_request_dto.g.dart';

/// ReviewUpgradeRequestDto
///
/// Properties:
/// * [action]
@BuiltValue()
abstract class ReviewUpgradeRequestDto
    implements Built<ReviewUpgradeRequestDto, ReviewUpgradeRequestDtoBuilder> {
  @BuiltValueField(wireName: r'action')
  ReviewUpgradeRequestDtoActionEnum get action;
  // enum actionEnum {  approve,  reject,  };

  ReviewUpgradeRequestDto._();

  factory ReviewUpgradeRequestDto([
    void updates(ReviewUpgradeRequestDtoBuilder b),
  ]) = _$ReviewUpgradeRequestDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ReviewUpgradeRequestDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ReviewUpgradeRequestDto> get serializer =>
      _$ReviewUpgradeRequestDtoSerializer();
}

class _$ReviewUpgradeRequestDtoSerializer
    implements PrimitiveSerializer<ReviewUpgradeRequestDto> {
  @override
  final Iterable<Type> types = const [
    ReviewUpgradeRequestDto,
    _$ReviewUpgradeRequestDto,
  ];

  @override
  final String wireName = r'ReviewUpgradeRequestDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ReviewUpgradeRequestDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'action';
    yield serializers.serialize(
      object.action,
      specifiedType: const FullType(ReviewUpgradeRequestDtoActionEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ReviewUpgradeRequestDto object, {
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
    required ReviewUpgradeRequestDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'action':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      ReviewUpgradeRequestDtoActionEnum,
                    ),
                  )
                  as ReviewUpgradeRequestDtoActionEnum;
          result.action = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ReviewUpgradeRequestDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ReviewUpgradeRequestDtoBuilder();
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

class ReviewUpgradeRequestDtoActionEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'approve')
  static const ReviewUpgradeRequestDtoActionEnum approve =
      _$reviewUpgradeRequestDtoActionEnum_approve;
  @BuiltValueEnumConst(wireName: r'reject')
  static const ReviewUpgradeRequestDtoActionEnum reject =
      _$reviewUpgradeRequestDtoActionEnum_reject;

  static Serializer<ReviewUpgradeRequestDtoActionEnum> get serializer =>
      _$reviewUpgradeRequestDtoActionEnumSerializer;

  const ReviewUpgradeRequestDtoActionEnum._(String name) : super(name);

  static BuiltSet<ReviewUpgradeRequestDtoActionEnum> get values =>
      _$reviewUpgradeRequestDtoActionEnumValues;
  static ReviewUpgradeRequestDtoActionEnum valueOf(String name) =>
      _$reviewUpgradeRequestDtoActionEnumValueOf(name);
}

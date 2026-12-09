//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/staff_work_leave_term_version_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'staff_work_leave_terms_page_response_dto.g.dart';

/// StaffWorkLeaveTermsPageResponseDto
///
/// Properties:
/// * [items]
@BuiltValue()
abstract class StaffWorkLeaveTermsPageResponseDto
    implements
        Built<
          StaffWorkLeaveTermsPageResponseDto,
          StaffWorkLeaveTermsPageResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'items')
  BuiltList<StaffWorkLeaveTermVersionDto> get items;

  StaffWorkLeaveTermsPageResponseDto._();

  factory StaffWorkLeaveTermsPageResponseDto([
    void updates(StaffWorkLeaveTermsPageResponseDtoBuilder b),
  ]) = _$StaffWorkLeaveTermsPageResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(StaffWorkLeaveTermsPageResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<StaffWorkLeaveTermsPageResponseDto> get serializer =>
      _$StaffWorkLeaveTermsPageResponseDtoSerializer();
}

class _$StaffWorkLeaveTermsPageResponseDtoSerializer
    implements PrimitiveSerializer<StaffWorkLeaveTermsPageResponseDto> {
  @override
  final Iterable<Type> types = const [
    StaffWorkLeaveTermsPageResponseDto,
    _$StaffWorkLeaveTermsPageResponseDto,
  ];

  @override
  final String wireName = r'StaffWorkLeaveTermsPageResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    StaffWorkLeaveTermsPageResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType: const FullType(BuiltList, [
        FullType(StaffWorkLeaveTermVersionDto),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    StaffWorkLeaveTermsPageResponseDto object, {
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
    required StaffWorkLeaveTermsPageResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'items':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(StaffWorkLeaveTermVersionDto),
                    ]),
                  )
                  as BuiltList<StaffWorkLeaveTermVersionDto>;
          result.items.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  StaffWorkLeaveTermsPageResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = StaffWorkLeaveTermsPageResponseDtoBuilder();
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

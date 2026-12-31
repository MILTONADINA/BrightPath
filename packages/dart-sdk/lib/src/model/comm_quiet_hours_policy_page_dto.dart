//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/comm_quiet_hours_policy_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'comm_quiet_hours_policy_page_dto.g.dart';

/// CommQuietHoursPolicyPageDto
///
/// Properties:
/// * [items]
/// * [total]
/// * [page]
/// * [limit]
@BuiltValue()
abstract class CommQuietHoursPolicyPageDto
    implements
        Built<CommQuietHoursPolicyPageDto, CommQuietHoursPolicyPageDtoBuilder> {
  @BuiltValueField(wireName: r'items')
  BuiltList<CommQuietHoursPolicyResponseDto> get items;

  @BuiltValueField(wireName: r'total')
  num get total;

  @BuiltValueField(wireName: r'page')
  num get page;

  @BuiltValueField(wireName: r'limit')
  num get limit;

  CommQuietHoursPolicyPageDto._();

  factory CommQuietHoursPolicyPageDto(
          [void updates(CommQuietHoursPolicyPageDtoBuilder b)]) =
      _$CommQuietHoursPolicyPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CommQuietHoursPolicyPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CommQuietHoursPolicyPageDto> get serializer =>
      _$CommQuietHoursPolicyPageDtoSerializer();
}

class _$CommQuietHoursPolicyPageDtoSerializer
    implements PrimitiveSerializer<CommQuietHoursPolicyPageDto> {
  @override
  final Iterable<Type> types = const [
    CommQuietHoursPolicyPageDto,
    _$CommQuietHoursPolicyPageDto
  ];

  @override
  final String wireName = r'CommQuietHoursPolicyPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CommQuietHoursPolicyPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType: const FullType(
          BuiltList, [FullType(CommQuietHoursPolicyResponseDto)]),
    );
    yield r'total';
    yield serializers.serialize(
      object.total,
      specifiedType: const FullType(num),
    );
    yield r'page';
    yield serializers.serialize(
      object.page,
      specifiedType: const FullType(num),
    );
    yield r'limit';
    yield serializers.serialize(
      object.limit,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CommQuietHoursPolicyPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required CommQuietHoursPolicyPageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'items':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                BuiltList, [FullType(CommQuietHoursPolicyResponseDto)]),
          ) as BuiltList<CommQuietHoursPolicyResponseDto>;
          result.items.replace(valueDes);
          break;
        case r'total':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.total = valueDes;
          break;
        case r'page':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.page = valueDes;
          break;
        case r'limit':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.limit = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CommQuietHoursPolicyPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CommQuietHoursPolicyPageDtoBuilder();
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

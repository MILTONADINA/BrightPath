//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/security_lockout_event_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'security_lockouts_page_dto.g.dart';

/// SecurityLockoutsPageDto
///
/// Properties:
/// * [data]
/// * [page]
/// * [limit]
/// * [hasMore]
@BuiltValue()
abstract class SecurityLockoutsPageDto
    implements Built<SecurityLockoutsPageDto, SecurityLockoutsPageDtoBuilder> {
  @BuiltValueField(wireName: r'data')
  BuiltList<SecurityLockoutEventDto> get data;

  @BuiltValueField(wireName: r'page')
  num get page;

  @BuiltValueField(wireName: r'limit')
  num get limit;

  @BuiltValueField(wireName: r'has_more')
  bool get hasMore;

  SecurityLockoutsPageDto._();

  factory SecurityLockoutsPageDto(
          [void updates(SecurityLockoutsPageDtoBuilder b)]) =
      _$SecurityLockoutsPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SecurityLockoutsPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SecurityLockoutsPageDto> get serializer =>
      _$SecurityLockoutsPageDtoSerializer();
}

class _$SecurityLockoutsPageDtoSerializer
    implements PrimitiveSerializer<SecurityLockoutsPageDto> {
  @override
  final Iterable<Type> types = const [
    SecurityLockoutsPageDto,
    _$SecurityLockoutsPageDto
  ];

  @override
  final String wireName = r'SecurityLockoutsPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SecurityLockoutsPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType:
          const FullType(BuiltList, [FullType(SecurityLockoutEventDto)]),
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
    yield r'has_more';
    yield serializers.serialize(
      object.hasMore,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    SecurityLockoutsPageDto object, {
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
    required SecurityLockoutsPageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'data':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(BuiltList, [FullType(SecurityLockoutEventDto)]),
          ) as BuiltList<SecurityLockoutEventDto>;
          result.data.replace(valueDes);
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
        case r'has_more':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.hasMore = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SecurityLockoutsPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SecurityLockoutsPageDtoBuilder();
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

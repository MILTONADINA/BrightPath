//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/admissions_application_queue_item_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/admissions_page_meta_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'admissions_application_queue_page_dto.g.dart';

/// AdmissionsApplicationQueuePageDto
///
/// Properties:
/// * [data]
/// * [meta]
@BuiltValue()
abstract class AdmissionsApplicationQueuePageDto
    implements
        Built<
          AdmissionsApplicationQueuePageDto,
          AdmissionsApplicationQueuePageDtoBuilder
        > {
  @BuiltValueField(wireName: r'data')
  BuiltList<AdmissionsApplicationQueueItemDto> get data;

  @BuiltValueField(wireName: r'meta')
  AdmissionsPageMetaDto get meta;

  AdmissionsApplicationQueuePageDto._();

  factory AdmissionsApplicationQueuePageDto([
    void updates(AdmissionsApplicationQueuePageDtoBuilder b),
  ]) = _$AdmissionsApplicationQueuePageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AdmissionsApplicationQueuePageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AdmissionsApplicationQueuePageDto> get serializer =>
      _$AdmissionsApplicationQueuePageDtoSerializer();
}

class _$AdmissionsApplicationQueuePageDtoSerializer
    implements PrimitiveSerializer<AdmissionsApplicationQueuePageDto> {
  @override
  final Iterable<Type> types = const [
    AdmissionsApplicationQueuePageDto,
    _$AdmissionsApplicationQueuePageDto,
  ];

  @override
  final String wireName = r'AdmissionsApplicationQueuePageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AdmissionsApplicationQueuePageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(AdmissionsApplicationQueueItemDto),
      ]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(AdmissionsPageMetaDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AdmissionsApplicationQueuePageDto object, {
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
    required AdmissionsApplicationQueuePageDtoBuilder result,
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
                      FullType(AdmissionsApplicationQueueItemDto),
                    ]),
                  )
                  as BuiltList<AdmissionsApplicationQueueItemDto>;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(AdmissionsPageMetaDto),
                  )
                  as AdmissionsPageMetaDto;
          result.meta.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AdmissionsApplicationQueuePageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AdmissionsApplicationQueuePageDtoBuilder();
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

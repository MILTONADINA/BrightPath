//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/durable_process_audit_events_meta_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/durable_process_audit_fact_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'durable_process_audit_events_page_dto.g.dart';

/// DurableProcessAuditEventsPageDto
///
/// Properties:
/// * [data]
/// * [meta]
@BuiltValue()
abstract class DurableProcessAuditEventsPageDto
    implements
        Built<
          DurableProcessAuditEventsPageDto,
          DurableProcessAuditEventsPageDtoBuilder
        > {
  @BuiltValueField(wireName: r'data')
  BuiltList<DurableProcessAuditFactDto> get data;

  @BuiltValueField(wireName: r'meta')
  DurableProcessAuditEventsMetaDto get meta;

  DurableProcessAuditEventsPageDto._();

  factory DurableProcessAuditEventsPageDto([
    void updates(DurableProcessAuditEventsPageDtoBuilder b),
  ]) = _$DurableProcessAuditEventsPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(DurableProcessAuditEventsPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<DurableProcessAuditEventsPageDto> get serializer =>
      _$DurableProcessAuditEventsPageDtoSerializer();
}

class _$DurableProcessAuditEventsPageDtoSerializer
    implements PrimitiveSerializer<DurableProcessAuditEventsPageDto> {
  @override
  final Iterable<Type> types = const [
    DurableProcessAuditEventsPageDto,
    _$DurableProcessAuditEventsPageDto,
  ];

  @override
  final String wireName = r'DurableProcessAuditEventsPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    DurableProcessAuditEventsPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(DurableProcessAuditFactDto),
      ]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(DurableProcessAuditEventsMetaDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    DurableProcessAuditEventsPageDto object, {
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
    required DurableProcessAuditEventsPageDtoBuilder result,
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
                      FullType(DurableProcessAuditFactDto),
                    ]),
                  )
                  as BuiltList<DurableProcessAuditFactDto>;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      DurableProcessAuditEventsMetaDto,
                    ),
                  )
                  as DurableProcessAuditEventsMetaDto;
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
  DurableProcessAuditEventsPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = DurableProcessAuditEventsPageDtoBuilder();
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

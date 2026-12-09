//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/alumni_job_report_item_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_job_reports_page_dto.g.dart';

/// AlumniJobReportsPageDto
///
/// Properties:
/// * [items]
/// * [nextCursor]
@BuiltValue()
abstract class AlumniJobReportsPageDto
    implements Built<AlumniJobReportsPageDto, AlumniJobReportsPageDtoBuilder> {
  @BuiltValueField(wireName: r'items')
  BuiltList<AlumniJobReportItemDto> get items;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  AlumniJobReportsPageDto._();

  factory AlumniJobReportsPageDto([
    void updates(AlumniJobReportsPageDtoBuilder b),
  ]) = _$AlumniJobReportsPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniJobReportsPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniJobReportsPageDto> get serializer =>
      _$AlumniJobReportsPageDtoSerializer();
}

class _$AlumniJobReportsPageDtoSerializer
    implements PrimitiveSerializer<AlumniJobReportsPageDto> {
  @override
  final Iterable<Type> types = const [
    AlumniJobReportsPageDto,
    _$AlumniJobReportsPageDto,
  ];

  @override
  final String wireName = r'AlumniJobReportsPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniJobReportsPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType: const FullType(BuiltList, [
        FullType(AlumniJobReportItemDto),
      ]),
    );
    yield r'next_cursor';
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
    AlumniJobReportsPageDto object, {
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
    required AlumniJobReportsPageDtoBuilder result,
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
                      FullType(AlumniJobReportItemDto),
                    ]),
                  )
                  as BuiltList<AlumniJobReportItemDto>;
          result.items.replace(valueDes);
          break;
        case r'next_cursor':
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
  AlumniJobReportsPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniJobReportsPageDtoBuilder();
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

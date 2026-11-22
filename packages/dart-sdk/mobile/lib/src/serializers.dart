//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_import

import 'package:one_of_serializer/any_of_serializer.dart';
import 'package:one_of_serializer/one_of_serializer.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/serializer.dart';
import 'package:built_value/standard_json_plugin.dart';
import 'package:built_value/iso_8601_date_time_serializer.dart';
import 'package:brightpath_mobile_api/src/date_serializer.dart';
import 'package:brightpath_mobile_api/src/model/date.dart';

import 'package:brightpath_mobile_api/src/model/app_role.dart';
import 'package:brightpath_mobile_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_mobile_api/src/model/commit_configured_session_dto.dart';
import 'package:brightpath_mobile_api/src/model/commit_mark_dto.dart';
import 'package:brightpath_mobile_api/src/model/create_grade_dto.dart';
import 'package:brightpath_mobile_api/src/model/event_feed_item_dto.dart';
import 'package:brightpath_mobile_api/src/model/event_feed_response_dto.dart';
import 'package:brightpath_mobile_api/src/model/events_controller_list200_response.dart';

part 'serializers.g.dart';

@SerializersFor([
  AppRole,
  BrightPathResponseMeta,
  CommitConfiguredSessionDto,
  CommitMarkDto,
  CreateGradeDto,
  EventFeedItemDto,
  EventFeedResponseDto,
  EventsControllerList200Response,
])
Serializers serializers = (_$serializers.toBuilder()
      ..addBuilderFactory(
        const FullType(BuiltList, [FullType(CreateGradeDto)]),
        () => ListBuilder<CreateGradeDto>(),
      )
      ..add(const OneOfSerializer())
      ..add(const AnyOfSerializer())
      ..add(const DateSerializer())
      ..add(Iso8601DateTimeSerializer()))
    .build();

Serializers standardSerializers =
    (serializers.toBuilder()..addPlugin(StandardJsonPlugin())).build();
